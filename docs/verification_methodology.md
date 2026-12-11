# TruthLens Verification Methodology

## Core Principle: Document-Scoped Grounding

TruthLens verifies factual claims **strictly against the reference PDFs provided by the user**. It does not attempt to establish universal truth from open-world parametric memory, and it never fabricates citations, passages, or page numbers.

## 7-Step Verification Pipeline

1. **Document Ingestion & Scanned PDF Detection**
   - PyMuPDF extracts selectable text page-by-page (`page_number` 1-indexed).
   - If total non-whitespace characters across all pages are below 30, TruthLens flags the file as `OCR_NOT_SUPPORTED` and informs the user rather than hallucinating or returning fake extraction success.

2. **Overlapping Text Chunking**
   - Page text is split into overlapping chunks (`chunk_size = 750` chars, `chunk_overlap = 150` chars), preferring sentence and word boundaries.
   - Each chunk preserves `document_id`, `page_number`, and `chunk_text`.

3. **Semantic Vector Indexing**
   - Chunks are embedded using `sentence-transformers/all-MiniLM-L6-v2` with L2 normalization.
   - Vectors are stored in FAISS `IndexIDMap2(IndexFlatIP)` mapped directly to `DocumentChunk.id`.

4. **Factual Claim Extraction**
   - Google Gemini identifies atomic, verifiable factual assertions (`quantitative`, `temporal`, `entity_fact`, `causal`, `procedural`, `general_fact`).
   - Subjective opinions, questions, and instructions are excluded.

5. **User-Scoped Evidence Retrieval**
   - Each claim is embedded and searched in FAISS.
   - Results are filtered in SQLite so only chunks belonging to the authenticated user's selected `READY` documents are eligible.
   - Weakly relevant passages below `MIN_SIMILARITY_THRESHOLD` (`0.25`) are filtered out.
   - **Important:** Cosine similarity is reported transparently as *Retrieval Similarity (match score)*, never as a truth probability.

6. **Evidence-Based Classification & Citation Validation**
   - If zero passages meet the retrieval threshold, TruthLens deterministically classifies the claim as `INSUFFICIENT_EVIDENCE` without invoking speculative LLM reasoning.
   - Otherwise, retrieved passages are enclosed in `<untrusted_document_evidence>` tags to defend against prompt injection embedded inside PDFs.
   - Gemini classifies each claim into:
     - `SUPPORTED`: Retrieved evidence sufficiently confirms the claim.
     - `CONTRADICTED`: Retrieved evidence directly conflicts with the claim.
     - `INSUFFICIENT_EVIDENCE`: Evidence is missing, weak, incomplete, or internally conflicting.
   - Cited evidence indices returned by the model are validated against the actual retrieved chunk list—the model cannot invent document names, quotes, or page numbers.

7. **Structured Report & Persistence**
   - Claims, explanations, verified evidence passages, page references, and retrieval similarity scores are persisted in SQLite for auditing and longitudinal analytics.
