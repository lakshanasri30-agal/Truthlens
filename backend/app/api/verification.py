import json
import logging
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import Document, User, Verification
from app.schemas.schemas import (
    VerificationReportOut,
    VerificationRunRequest,
    VerificationSummaryOut,
)
from app.services.claim_extractor import GeminiConfigurationError, GeminiExecutionError
from app.services.report_generator import ReportGenerator, build_verification_report_out

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/verification", tags=["Verification"])


@router.post("/run", response_model=VerificationReportOut, status_code=status.HTTP_201_CREATED)
def run_verification(
    payload: VerificationRunRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    submitted_text = payload.text.strip()
    if len(submitted_text) < 15:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Submitted text must contain at least 15 characters.",
        )

    requested_ids = list(dict.fromkeys(payload.document_ids))
    docs = (
        db.query(Document)
        .filter(Document.id.in_(requested_ids), Document.user_id == current_user.id)
        .all()
    )

    if len(docs) != len(requested_ids):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One or more selected documents were not found in your account.",
        )

    not_ready = [d.filename for d in docs if d.processing_status != "READY"]
    if not_ready:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot verify against unindexed documents: {', '.join(not_ready)}.",
        )

    generator = ReportGenerator()
    try:
        report = generator.run_verification(
            db=db,
            user_id=current_user.id,
            submitted_text=submitted_text,
            documents=docs,
        )
        return report
    except GeminiConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "GEMINI_API_KEY_MISSING", "message": str(exc)},
        ) from exc
    except GeminiExecutionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


@router.get("", response_model=List[VerificationSummaryOut])
def list_verifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    records = (
        db.query(Verification)
        .filter(Verification.user_id == current_user.id)
        .order_by(Verification.created_at.desc())
        .all()
    )

    summaries: List[VerificationSummaryOut] = []
    for rec in records:
        supported = sum(1 for c in rec.claims if c.status == "SUPPORTED")
        contradicted = sum(1 for c in rec.claims if c.status == "CONTRADICTED")
        insufficient = sum(1 for c in rec.claims if c.status == "INSUFFICIENT_EVIDENCE")
        summaries.append(
            VerificationSummaryOut(
                id=rec.id,
                verification_code=f"VER-{rec.id:04d}",
                document_names=json.loads(rec.document_names_json or "[]"),
                total_claims=rec.total_claims,
                supported_count=supported,
                contradicted_count=contradicted,
                insufficient_count=insufficient,
                summary=rec.summary,
                created_at=rec.created_at,
            )
        )
    return summaries


@router.get("/{verification_id}", response_model=VerificationReportOut)
def get_verification(
    verification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = (
        db.query(Verification)
        .filter(Verification.id == verification_id, Verification.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Verification report not found.")
    return build_verification_report_out(rec)


@router.delete("/{verification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_verification(
    verification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = (
        db.query(Verification)
        .filter(Verification.id == verification_id, Verification.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Verification report not found.")
    db.delete(rec)
    db.commit()
    return None
