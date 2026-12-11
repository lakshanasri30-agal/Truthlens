# TruthLens — AI-Powered Claim Verification & Trust Analysis Platform

TruthLens verifies factual claims in AI-generated text strictly against user-provided reference PDF documents. Every extracted claim is classified as **SUPPORTED**, **CONTRADICTED**, or **INSUFFICIENT EVIDENCE** with retrieved source passages, PDF filenames, page numbers, and transparent retrieval similarity scores.

> **Scope Note:** TruthLens verifies claims against your supplied reference documents—it does not establish universal truth, and it never fabricates citations, evidence passages, or page numbers.

---

## Tech Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, Lucide React, Recharts
- **Backend:** Python, FastAPI, SQLAlchemy, SQLite, Pydantic
- **AI & Retrieval:** Google Gemini (`google-genai`), Sentence Transformers (`all-MiniLM-L6-v2`), FAISS (`faiss-cpu`)
- **PDF Processing:** PyMuPDF (`fitz`)
- **Authentication & Security:** `bcrypt` password hashing, JWT bearer tokens, filename sanitization, PDF magic-byte validation, per-IP rate limiting, prompt-injection isolation

---

## Project Structure

```text
TruthLens/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── types/
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── database/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── services/
│   │       ├── document_processor.py
│   │       ├── embedding_service.py
│   │       ├── retrieval_service.py
│   │       ├── claim_extractor.py
│   │       ├── verification_engine.py
│   │       └── report_generator.py
│   ├── tests/
│   ├── uploads/
│   ├── main.py
│   ├── requirements.txt
│   └── .env.example
├── docs/
│   ├── architecture.md
│   └── verification_methodology.md
└── README.md
```

---

## Setup & Installation

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install Python dependencies:
```bash
pip install -r requirements.txt
```

Configure environment variables:
```bash
cp .env.example .env
```
Edit `backend/.env` and set your keys:
- `GEMINI_API_KEY`: Your Google Gemini API key (required for claim extraction and verification).
- `SECRET_KEY`: A strong random string for signing JWT authentication tokens.

Start the FastAPI server:
```bash
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```
Interactive API documentation is available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Running Tests

From the workspace root (or `backend/`):
```bash
pytest backend/tests -v -s
```

The test suite verifies:
- PyMuPDF text extraction, page metadata preservation, and overlapping chunking
- Graceful `OCR_NOT_SUPPORTED` handling for scanned/image-only PDFs
- Invalid file upload rejection (non-PDF extensions, invalid magic bytes, empty files)
- Clear `503` configuration errors when `GEMINI_API_KEY` is missing
- SentenceTransformer embeddings (`all-MiniLM-L6-v2`) and FAISS `IndexIDMap2` retrieval
- Strict user isolation across documents, retrieval, and verification reports
- End-to-end verification pipeline, citation index validation, and cascading SQLite cleanup
- Controlled multi-page retrieval precision benchmark

---

## Deployment

- **Frontend (Vercel):** Connect `frontend/` as the root directory, set `VITE_API_BASE_URL` to your deployed backend URL, and build with `npm run build` (`dist/`). `frontend/vercel.json` handles SPA routing.
- **Backend (Render):** Set root directory to `backend/`, build command `pip install -r requirements.txt`, start command `uvicorn main:app --host 0.0.0.0 --port $PORT`, and configure `GEMINI_API_KEY`, `SECRET_KEY`, and `CORS_ORIGINS` in Render environment variables.

---

## Documentation

- [System Architecture](docs/architecture.md)
- [Verification Methodology](docs/verification_methodology.md)
