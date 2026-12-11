export type ClaimStatus = 'SUPPORTED' | 'CONTRADICTED' | 'INSUFFICIENT_EVIDENCE';

export interface User {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface DocumentItem {
  id: number;
  filename: string;
  file_size: number;
  page_count: number;
  chunk_count: number;
  processing_status: 'READY' | 'OCR_NOT_SUPPORTED' | 'FAILED' | 'PROCESSING';
  status_message: string | null;
  upload_date: string;
}

export interface DocumentChunkPreview {
  id: number;
  page_number: number;
  chunk_text: string;
}

export interface DocumentDetail extends DocumentItem {
  chunks: DocumentChunkPreview[];
}

export interface EvidenceItem {
  id: number;
  document_id: number | null;
  document_name: string;
  chunk_id: number | null;
  page_number: number;
  evidence_text: string;
  retrieval_similarity: number;
}

export interface ClaimResult {
  id: number;
  claim_index: number;
  claim_text: string;
  claim_type: string;
  status: ClaimStatus;
  explanation: string;
  retrieval_similarity: number;
  evidence: EvidenceItem[];
}

export interface VerificationReport {
  id: number;
  verification_code: string;
  submitted_text: string;
  document_ids: number[];
  document_names: string[];
  total_claims: number;
  supported_count: number;
  contradicted_count: number;
  insufficient_count: number;
  summary: string;
  created_at: string;
  claims: ClaimResult[];
}

export interface VerificationSummary {
  id: number;
  verification_code: string;
  document_names: string[];
  total_claims: number;
  supported_count: number;
  contradicted_count: number;
  insufficient_count: number;
  summary: string;
  created_at: string;
}

export interface ActivityPoint {
  date: string;
  verifications: number;
  supported: number;
  contradicted: number;
  insufficient: number;
}

export interface AnalyticsSummary {
  total_verifications: number;
  total_documents: number;
  ready_documents: number;
  total_claims: number;
  supported_claims: number;
  contradicted_claims: number;
  insufficient_claims: number;
  activity_over_time: ActivityPoint[];
  recent_verifications: VerificationSummary[];
}

export interface HealthStatus {
  status: string;
  gemini_configured: boolean;
  gemini_model: string;
  embedding_model: string;
  database: string;
}
