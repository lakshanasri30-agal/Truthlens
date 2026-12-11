import logging
from pathlib import Path
from typing import List
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.security import sanitize_filename
from app.database.session import get_db
from app.models.models import Document, DocumentChunk, User
from app.schemas.schemas import DocumentChunkPreview, DocumentDetailOut, DocumentOut
from app.services.document_processor import InvalidPDFError, extract_and_chunk_pdf
from app.services.retrieval_service import get_retrieval_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/documents", tags=["Documents"])


def _to_document_out(doc: Document, chunk_count: int) -> DocumentOut:
    return DocumentOut(
        id=doc.id,
        filename=doc.filename,
        file_size=doc.file_size,
        page_count=doc.page_count,
        chunk_count=chunk_count,
        processing_status=doc.processing_status,
        status_message=doc.status_message,
        upload_date=doc.upload_date,
    )


@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()

    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF documents (.pdf) are supported.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if len(content) > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    # Verify PDF magic header to block disguised non-PDF files
    if not content[:5].startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file signature. The uploaded file is not a valid PDF.",
        )

    safe_name = sanitize_filename(file.filename)
    storage_name = f"user_{current_user.id}_{uuid4().hex}_{safe_name}"
    saved_path = settings.UPLOAD_DIR / storage_name
    saved_path.write_bytes(content)

    try:
        processed = extract_and_chunk_pdf(saved_path)
    except InvalidPDFError as exc:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        saved_path.unlink(missing_ok=True)
        logger.exception("Unexpected error processing PDF %s", safe_name)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to process PDF document.",
        ) from exc

    doc_status = "OCR_NOT_SUPPORTED" if processed.is_scanned else "READY"
    doc = Document(
        user_id=current_user.id,
        filename=safe_name,
        file_path=str(saved_path),
        file_size=len(content),
        page_count=processed.page_count,
        processing_status=doc_status,
        status_message=processed.status_message,
    )
    db.add(doc)
    db.flush()

    chunk_rows: List[DocumentChunk] = []
    if not processed.is_scanned and processed.chunks:
        for ch in processed.chunks:
            row = DocumentChunk(
                document_id=doc.id,
                page_number=ch.page_number,
                chunk_text=ch.text,
            )
            db.add(row)
            chunk_rows.append(row)
        db.flush()

        try:
            retrieval_service = get_retrieval_service()
            chunk_ids = [r.id for r in chunk_rows]
            chunk_texts = [r.chunk_text for r in chunk_rows]
            retrieval_service.add_chunks(chunk_ids=chunk_ids, chunk_texts=chunk_texts)
            for r in chunk_rows:
                r.vector_id = r.id
        except Exception as exc:
            db.rollback()
            saved_path.unlink(missing_ok=True)
            logger.exception("Failed to index chunks in FAISS for %s", safe_name)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to index document embeddings: {exc}",
            ) from exc

    db.commit()
    db.refresh(doc)
    logger.info(
        "Uploaded document id=%s user_id=%s status=%s chunks=%d",
        doc.id,
        current_user.id,
        doc.processing_status,
        len(chunk_rows),
    )
    return _to_document_out(doc, len(chunk_rows))


@router.get("", response_model=List[DocumentOut])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    docs = (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.upload_date.desc())
        .all()
    )
    return [_to_document_out(doc, len(doc.chunks)) for doc in docs]


@router.get("/{document_id}", response_model=DocumentDetailOut)
def get_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    chunks = [DocumentChunkPreview.model_validate(c) for c in doc.chunks]
    return DocumentDetailOut(
        id=doc.id,
        filename=doc.filename,
        file_size=doc.file_size,
        page_count=doc.page_count,
        chunk_count=len(chunks),
        processing_status=doc.processing_status,
        status_message=doc.status_message,
        upload_date=doc.upload_date,
        chunks=chunks,
    )


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    vector_ids = [c.vector_id for c in doc.chunks if c.vector_id is not None]
    file_path = Path(doc.file_path)

    db.delete(doc)
    db.commit()

    if vector_ids:
        try:
            get_retrieval_service().remove_chunk_ids(vector_ids)
        except Exception as exc:
            logger.warning("Failed removing vectors for deleted document %s: %s", document_id, exc)

    file_path.unlink(missing_ok=True)
    return None
