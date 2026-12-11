# TruthLens System Architecture

## Overview

TruthLens is a full-stack Retrieval-Augmented Generation (RAG) verification platform built to evaluate factual claims in AI-generated text strictly against user-supplied PDF reference documents.

```mermaid
flowchart LR
    UI["React + Vite + TypeScript UI"] -->|REST + JWT| API["FastAPI Backend"]
    API -->|Auth & Reports| DB["SQLite + SQLAlchemy"]
    API -->|PDF Extraction| PDF["PyMuPDF (fitz)"]
    PDF -->|Page Chunks| EMB["Sentence Transformers (all-MiniLM-L6-v2)"]
    EMB -->|L2-Normalized Vectors| FAISS["FAISS IndexIDMap2(IndexFlatIP)"]
    API -->|Claim Extraction| GEM1["Google Gemini API"]
    GEM1 -->|Atomic Claims| FAISS
    FAISS -->|Top-K Evidence + Pages| GEM2["Google Gemini Verification Engine"]
    GEM2 -->|Grounded Classifications| DB
```

## Components

### 1. Frontend (`frontend/`)
- **Framework:** React 18, TypeScript, Vite, Tailwind CSS.
- **Data Visualization:** Recharts (claim distribution, activity over time, supported vs. contradicted bar chart).
- **Routing & State:** React Router v7 with JWT-backed `AuthProvider` context and `ProtectedRoute` guards.
- **Security:** Zero AI provider keys or secrets exist in frontend code; all AI operations execute server-side.

### 2. Backend (`backend/`)
- **API Layer (`app/api/`):** FastAPI REST routers for authentication, document ingestion, verification execution, analytics, and health monitoring.
- **Core Services (`app/services/`):**
  - `document_processor.py`: Extracts text page-by-page using PyMuPDF, detects scanned/image-only PDFs cleanly (`OCR_NOT_SUPPORTED`), and creates overlapping chunks preserving `page_number`.
  - `embedding_service.py`: Lazy-loads `all-MiniLM-L6-v2` and generates L2-normalized 384-dimensional float32 vectors.
  - `retrieval_service.py`: Maintains a persistent FAISS `IndexIDMap2(IndexFlatIP)` index keyed by `DocumentChunk.id`, enforcing user and document-selection filtering via SQLite metadata joins.
  - `claim_extractor.py`: Uses Google Gemini (`google-genai`) with JSON mode to decompose user text into atomic factual claims while ignoring opinions, questions, and instructions.
  - `verification_engine.py`: Prompts Gemini exclusively on retrieved passages wrapped in `<untrusted_document_evidence>` tags, validates output JSON, and cross-checks cited passage indices against actual retrieved chunks so the model cannot fabricate citations or page numbers.
  - `report_generator.py`: Orchestrates the pipeline and persists `Verification`, `Claim`, and `Evidence` records in SQLite.

### 3. Database Schema (`app/models/models.py`)
- `users` -> 1:N -> `documents` -> 1:N -> `document_chunks`
- `users` -> 1:N -> `verifications` -> 1:N -> `claims` -> 1:N -> `evidence`
- SQLite `PRAGMA foreign_keys=ON` and ORM `cascade="all, delete-orphan"` ensure full cleanup on document or history deletion.

### 4. Security Controls
- Passwords hashed with `bcrypt` (12 rounds); stateless bearer JWTs signed with HS256.
- Uploaded filenames sanitized; PDF uploads validated by extension, size limit (20 MB), and `%PDF-` file signature.
- Per-IP sliding-window rate limiting middleware (`RateLimitMiddleware`).
- Prompt-injection isolation treats PDF content strictly as untrusted data.
