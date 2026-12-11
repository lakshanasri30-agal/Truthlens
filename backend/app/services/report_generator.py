"""End-to-end verification pipeline orchestrator and report persistence."""

import json
import logging
from typing import List, Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import Claim, Document, Evidence, Verification
from app.schemas.schemas import ClaimResultOut, EvidenceOut, VerificationReportOut
from app.services.claim_extractor import ClaimExtractor
from app.services.retrieval_service import RetrievalService, get_retrieval_service
from app.services.verification_engine import VerificationEngine

logger = logging.getLogger(__name__)


def build_verification_report_out(verification: Verification) -> VerificationReportOut:
    """Serialize a persisted Verification ORM object into VerificationReportOut."""
    doc_ids = json.loads(verification.document_ids_json or "[]")
    doc_names = json.loads(verification.document_names_json or "[]")

    claims_out: List[ClaimResultOut] = []
    supported_count = 0
    contradicted_count = 0
    insufficient_count = 0

    for claim in verification.claims:
        if claim.status == "SUPPORTED":
            supported_count += 1
        elif claim.status == "CONTRADICTED":
            contradicted_count += 1
        else:
            insufficient_count += 1

        ev_list = [
            EvidenceOut(
                id=ev.id,
                document_id=ev.document_id,
                document_name=ev.document_name,
                chunk_id=ev.chunk_id,
                page_number=ev.page_number,
                evidence_text=ev.evidence_text,
                retrieval_similarity=ev.retrieval_similarity,
            )
            for ev in claim.evidence
        ]
        claims_out.append(
            ClaimResultOut(
                id=claim.id,
                claim_index=claim.claim_index,
                claim_text=claim.claim_text,
                claim_type=claim.claim_type,
                status=claim.status,  # type: ignore[arg-type]
                explanation=claim.explanation,
                retrieval_similarity=claim.retrieval_similarity,
                evidence=ev_list,
            )
        )

    return VerificationReportOut(
        id=verification.id,
        verification_code=f"VER-{verification.id:04d}",
        submitted_text=verification.submitted_text,
        document_ids=doc_ids,
        document_names=doc_names,
        total_claims=verification.total_claims,
        supported_count=supported_count,
        contradicted_count=contradicted_count,
        insufficient_count=insufficient_count,
        summary=verification.summary,
        created_at=verification.created_at,
        claims=claims_out,
    )


class ReportGenerator:
    """Coordinates claim extraction, FAISS retrieval, Gemini verification, and DB storage."""

    def __init__(
        self,
        claim_extractor: Optional[ClaimExtractor] = None,
        retrieval_service: Optional[RetrievalService] = None,
        verification_engine: Optional[VerificationEngine] = None,
    ) -> None:
        self.claim_extractor = claim_extractor or ClaimExtractor()
        self.retrieval_service = retrieval_service or get_retrieval_service()
        self.verification_engine = verification_engine or VerificationEngine()

    def run_verification(
        self,
        db: Session,
        user_id: int,
        submitted_text: str,
        documents: List[Document],
    ) -> VerificationReportOut:
        settings = get_settings()
        doc_ids = [doc.id for doc in documents]
        doc_names = [doc.filename for doc in documents]

        # Step 4: Extract verifiable factual claims via Gemini
        extracted_claims = self.claim_extractor.extract_claims(submitted_text)

        verification = Verification(
            user_id=user_id,
            submitted_text=submitted_text,
            document_ids_json=json.dumps(doc_ids),
            document_names_json=json.dumps(doc_names),
            total_claims=len(extracted_claims),
            summary="",
        )
        db.add(verification)
        db.flush()

        supported = 0
        contradicted = 0
        insufficient = 0

        for idx, ext_claim in enumerate(extracted_claims, start=1):
            # Step 5: Retrieve top semantic evidence chunks from FAISS for selected documents only
            retrieved_chunks, best_sim = self.retrieval_service.search_evidence(
                db=db,
                query_text=ext_claim.claim_text,
                user_id=user_id,
                document_ids=doc_ids,
                top_k=settings.TOP_K_EVIDENCE,
                min_similarity=settings.MIN_SIMILARITY_THRESHOLD,
            )

            # Step 6: Evidence-grounded classification
            verified = self.verification_engine.verify_claim(
                claim_text=ext_claim.claim_text,
                retrieved_chunks=retrieved_chunks,
                best_similarity=best_sim,
            )

            if verified.status == "SUPPORTED":
                supported += 1
            elif verified.status == "CONTRADICTED":
                contradicted += 1
            else:
                insufficient += 1

            claim_row = Claim(
                verification_id=verification.id,
                claim_index=idx,
                claim_text=ext_claim.claim_text,
                claim_type=ext_claim.claim_type,
                status=verified.status,
                explanation=verified.explanation,
                retrieval_similarity=verified.retrieval_similarity,
            )
            db.add(claim_row)
            db.flush()

            for ev_chunk in verified.evidence:
                ev_row = Evidence(
                    claim_id=claim_row.id,
                    document_id=ev_chunk.document_id,
                    document_name=ev_chunk.document_name,
                    chunk_id=ev_chunk.chunk_id,
                    page_number=ev_chunk.page_number,
                    evidence_text=ev_chunk.chunk_text,
                    retrieval_similarity=round(ev_chunk.similarity, 4),
                )
                db.add(ev_row)

        if len(extracted_claims) == 0:
            verification.summary = (
                "No verifiable factual claims were identified in the submitted text. "
                "Opinions, questions, and instructions are excluded from factual verification."
            )
        else:
            verification.summary = (
                f"Evaluated {len(extracted_claims)} factual claim(s) against "
                f"{len(documents)} reference document(s): {supported} supported, "
                f"{contradicted} contradicted, {insufficient} insufficient evidence."
            )

        db.commit()
        db.refresh(verification)
        return build_verification_report_out(verification)
