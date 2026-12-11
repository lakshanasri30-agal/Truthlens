"""PDF extraction, scanned-document detection, and overlapping text chunking."""

import logging
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List

import pymupdf as fitz

logger = logging.getLogger(__name__)


@dataclass
class ExtractedPage:
    page_number: int
    text: str


@dataclass
class TextChunk:
    page_number: int
    chunk_index: int
    text: str


@dataclass
class ProcessedDocumentResult:
    page_count: int
    is_scanned: bool
    metadata: Dict[str, str] = field(default_factory=dict)
    chunks: List[TextChunk] = field(default_factory=list)
    status_message: str = ""


class InvalidPDFError(ValueError):
    """Raised when an uploaded file is not a valid readable PDF."""


def _clean_page_text(raw_text: str) -> str:
    """Normalize whitespace while preserving sentence readability."""
    text = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    # Collapse excessive newlines and spaces
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def chunk_text_with_overlap(
    text: str,
    chunk_size: int = 750,
    chunk_overlap: int = 150,
) -> List[str]:
    """
    Split text into overlapping chunks, preferring sentence or word boundaries.

    Args:
        text: Cleaned page text.
        chunk_size: Target maximum character count per chunk.
        chunk_overlap: Number of overlapping characters preserved between adjacent chunks.
    """
    if not text:
        return []
    if chunk_size <= 0:
        raise ValueError("chunk_size must be positive")
    if chunk_overlap >= chunk_size:
        chunk_overlap = max(0, chunk_size // 4)

    if len(text) <= chunk_size:
        return [text]

    chunks: List[str] = []
    start = 0
    text_len = len(text)

    while start < text_len:
        end = min(start + chunk_size, text_len)

        if end < text_len:
            # Prefer breaking at a sentence boundary or whitespace in the second half of the window
            window = text[start:end]
            min_break = max(len(window) // 2, 1)
            sentence_break = max(
                window.rfind(". "),
                window.rfind("! "),
                window.rfind("? "),
                window.rfind("\n"),
            )
            if sentence_break >= min_break:
                end = start + sentence_break + 1
            else:
                space_break = window.rfind(" ")
                if space_break >= min_break:
                    end = start + space_break

        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)

        if end >= text_len:
            break

        next_start = max(end - chunk_overlap, start + 1)
        start = next_start

    return chunks


def extract_and_chunk_pdf(
    pdf_path: Path,
    chunk_size: int = 750,
    chunk_overlap: int = 150,
) -> ProcessedDocumentResult:
    """
    Extract text and page-level metadata from a PDF using PyMuPDF.
    Detects scanned/image-only PDFs gracefully without fabricating content.
    """
    try:
        doc = fitz.open(str(pdf_path))
    except Exception as exc:
        logger.warning("Failed to open PDF %s: %s", pdf_path.name, exc)
        raise InvalidPDFError("Uploaded file is corrupted or not a valid PDF document.") from exc

    try:
        page_count = len(doc)
        if page_count == 0:
            raise InvalidPDFError("Uploaded PDF contains zero pages.")

        raw_meta = doc.metadata or {}
        metadata = {str(k): str(v) for k, v in raw_meta.items() if v}

        pages: List[ExtractedPage] = []
        total_non_ws_chars = 0

        for idx in range(page_count):
            page = doc[idx]
            cleaned = _clean_page_text(page.get_text("text"))
            total_non_ws_chars += len(re.sub(r"\s+", "", cleaned))
            if cleaned:
                pages.append(ExtractedPage(page_number=idx + 1, text=cleaned))

        # Scanned PDF detection: PDF has pages, but virtually no selectable text
        if total_non_ws_chars < 30 or not pages:
            return ProcessedDocumentResult(
                page_count=page_count,
                is_scanned=True,
                metadata=metadata,
                chunks=[],
                status_message=(
                    "OCR is not supported in this initial version. This PDF appears to be scanned or "
                    "image-only with no extractable text. Please upload a text-based PDF."
                ),
            )

        all_chunks: List[TextChunk] = []
        chunk_idx = 0
        for page in pages:
            page_pieces = chunk_text_with_overlap(
                page.text,
                chunk_size=chunk_size,
                chunk_overlap=chunk_overlap,
            )
            for piece in page_pieces:
                chunk_idx += 1
                all_chunks.append(
                    TextChunk(
                        page_number=page.page_number,
                        chunk_index=chunk_idx,
                        text=piece,
                    )
                )

        return ProcessedDocumentResult(
            page_count=page_count,
            is_scanned=False,
            metadata=metadata,
            chunks=all_chunks,
            status_message=f"Extracted {len(all_chunks)} chunks across {page_count} page(s).",
        )
    finally:
        doc.close()
