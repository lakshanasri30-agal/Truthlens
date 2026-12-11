from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field

ClaimStatus = Literal["SUPPORTED", "CONTRADICTED", "INSUFFICIENT_EVIDENCE"]


# ---------- Auth Schemas ----------
class UserCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    current_password: Optional[str] = Field(default=None, min_length=1, max_length=128)
    new_password: Optional[str] = Field(default=None, min_length=8, max_length=128)


class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Document Schemas ----------
class DocumentChunkPreview(BaseModel):
    id: int
    page_number: int
    chunk_text: str

    model_config = {"from_attributes": True}


class DocumentOut(BaseModel):
    id: int
    filename: str
    file_size: int
    page_count: int
    chunk_count: int
    processing_status: str
    status_message: Optional[str] = None
    upload_date: datetime


class DocumentDetailOut(DocumentOut):
    chunks: List[DocumentChunkPreview] = []


# ---------- Verification Schemas ----------
class VerificationRunRequest(BaseModel):
    text: str = Field(..., min_length=15, max_length=30000)
    document_ids: List[int] = Field(..., min_length=1)


class EvidenceOut(BaseModel):
    id: int
    document_id: Optional[int]
    document_name: str
    chunk_id: Optional[int]
    page_number: int
    evidence_text: str
    retrieval_similarity: float


class ClaimResultOut(BaseModel):
    id: int
    claim_index: int
    claim_text: str
    claim_type: str
    status: ClaimStatus
    explanation: str
    retrieval_similarity: float
    evidence: List[EvidenceOut] = []


class VerificationReportOut(BaseModel):
    id: int
    verification_code: str
    submitted_text: str
    document_ids: List[int]
    document_names: List[str]
    total_claims: int
    supported_count: int
    contradicted_count: int
    insufficient_count: int
    summary: str
    created_at: datetime
    claims: List[ClaimResultOut] = []


class VerificationSummaryOut(BaseModel):
    id: int
    verification_code: str
    document_names: List[str]
    total_claims: int
    supported_count: int
    contradicted_count: int
    insufficient_count: int
    summary: str
    created_at: datetime


# ---------- Analytics & Health ----------
class ActivityPoint(BaseModel):
    date: str
    verifications: int
    supported: int
    contradicted: int
    insufficient: int


class AnalyticsSummaryOut(BaseModel):
    total_verifications: int
    total_documents: int
    ready_documents: int
    total_claims: int
    supported_claims: int
    contradicted_claims: int
    insufficient_claims: int
    activity_over_time: List[ActivityPoint]
    recent_verifications: List[VerificationSummaryOut]


class HealthOut(BaseModel):
    status: str
    gemini_configured: bool
    gemini_model: str
    embedding_model: str
    database: str
