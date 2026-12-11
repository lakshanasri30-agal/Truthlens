import json
from collections import defaultdict
from typing import Dict

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import Document, User, Verification
from app.schemas.schemas import ActivityPoint, AnalyticsSummaryOut, VerificationSummaryOut

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/summary", response_model=AnalyticsSummaryOut)
def get_analytics_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    docs = db.query(Document).filter(Document.user_id == current_user.id).all()
    verifications = (
        db.query(Verification)
        .filter(Verification.user_id == current_user.id)
        .order_by(Verification.created_at.desc())
        .all()
    )

    total_documents = len(docs)
    ready_documents = sum(1 for d in docs if d.processing_status == "READY")

    supported_total = 0
    contradicted_total = 0
    insufficient_total = 0

    daily_buckets: Dict[str, Dict[str, int]] = defaultdict(
        lambda: {"verifications": 0, "supported": 0, "contradicted": 0, "insufficient": 0}
    )

    recent_summaries = []

    for idx, ver in enumerate(verifications):
        date_key = ver.created_at.strftime("%Y-%m-%d")
        daily_buckets[date_key]["verifications"] += 1

        ver_supported = 0
        ver_contradicted = 0
        ver_insufficient = 0

        for claim in ver.claims:
            if claim.status == "SUPPORTED":
                ver_supported += 1
            elif claim.status == "CONTRADICTED":
                ver_contradicted += 1
            else:
                ver_insufficient += 1

        supported_total += ver_supported
        contradicted_total += ver_contradicted
        insufficient_total += ver_insufficient

        daily_buckets[date_key]["supported"] += ver_supported
        daily_buckets[date_key]["contradicted"] += ver_contradicted
        daily_buckets[date_key]["insufficient"] += ver_insufficient

        if idx < 5:
            recent_summaries.append(
                VerificationSummaryOut(
                    id=ver.id,
                    verification_code=f"VER-{ver.id:04d}",
                    document_names=json.loads(ver.document_names_json or "[]"),
                    total_claims=ver.total_claims,
                    supported_count=ver_supported,
                    contradicted_count=ver_contradicted,
                    insufficient_count=ver_insufficient,
                    summary=ver.summary,
                    created_at=ver.created_at,
                )
            )

    activity_over_time = [
        ActivityPoint(
            date=date_key,
            verifications=vals["verifications"],
            supported=vals["supported"],
            contradicted=vals["contradicted"],
            insufficient=vals["insufficient"],
        )
        for date_key, vals in sorted(daily_buckets.items())
    ]

    total_claims = supported_total + contradicted_total + insufficient_total

    return AnalyticsSummaryOut(
        total_verifications=len(verifications),
        total_documents=total_documents,
        ready_documents=ready_documents,
        total_claims=total_claims,
        supported_claims=supported_total,
        contradicted_claims=contradicted_total,
        insufficient_claims=insufficient_total,
        activity_over_time=activity_over_time,
        recent_verifications=recent_summaries,
    )
