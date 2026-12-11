"""Controlled benchmark evaluating real PyMuPDF + SentenceTransformer + FAISS retrieval precision."""

from pathlib import Path
from typing import List, Tuple

import pymupdf as fitz

from app.models.models import Document, DocumentChunk
from app.services.document_processor import extract_and_chunk_pdf


def _create_benchmark_pdf(path: Path, pages: List[str]) -> Path:
    doc = fitz.open()
    for text in pages:
        page = doc.new_page()
        page.insert_textbox(fitz.Rect(50, 50, 545, 780), text, fontsize=11)
    doc.save(str(path))
    doc.close()
    return path


def test_controlled_retrieval_precision_benchmark(test_env, tmp_path: Path):
    """
    Index a controlled 5-page multi-topic reference PDF using real PyMuPDF + all-MiniLM-L6-v2 + FAISS
    and measure top-1 / top-3 page retrieval precision across known factual queries.
    """
    pages = [
        "Section 1 - Revenue: TruthLens SaaS platform generated 18.4 million USD in recurring revenue in 2025.",
        "Section 2 - Latency: Median API response latency across the Frankfurt cluster was 42 milliseconds.",
        "Section 3 - Workforce: Total full-time engineering staff grew from 64 to 98 employees in Q4.",
        "Section 4 - Compliance: All customer PDF uploads are encrypted at rest using AES-256.",
        "Section 5 - Energy: Data center operations achieved 91 percent renewable electricity matching.",
    ]
    pdf_path = _create_benchmark_pdf(tmp_path / "benchmark_corpus.pdf", pages)
    processed = extract_and_chunk_pdf(pdf_path)
    assert len(processed.chunks) == 5

    # Ground-truth benchmark pairs: (claim_text, expected_page_number_or_None)
    benchmark_queries: List[Tuple[str, int | None]] = [
        ("TruthLens generated 18.4 million USD in recurring revenue during 2025.", 1),
        ("Median API response latency in Frankfurt was 120 milliseconds.", 2),  # Contradicted claim -> must still retrieve page 2
        ("The engineering team expanded to 98 full-time employees in Q4.", 3),
        ("Customer PDF files are encrypted at rest with AES-256.", 4),
        ("Data centers achieved 91% renewable electricity matching.", 5),
        ("Quantum computing chips reduced battery weight by 40 percent.", None),  # Out-of-corpus -> should not falsely match strongly
    ]

    with test_env["SessionLocal"]() as db:
        # Create user & document directly in isolated test DB
        from app.models.models import User
        from app.core.security import hash_password

        user = User(name="Bench", email="bench_ret@example.com", password_hash=hash_password("Pass12345!"))
        db.add(user)
        db.flush()

        doc = Document(
            user_id=user.id,
            filename="benchmark_corpus.pdf",
            file_path=str(pdf_path),
            file_size=pdf_path.stat().st_size,
            page_count=processed.page_count,
            processing_status="READY",
        )
        db.add(doc)
        db.flush()

        chunk_rows = []
        for ch in processed.chunks:
            row = DocumentChunk(document_id=doc.id, page_number=ch.page_number, chunk_text=ch.text)
            db.add(row)
            chunk_rows.append(row)
        db.flush()

        test_env["retrieval"].add_chunks(
            chunk_ids=[r.id for r in chunk_rows],
            chunk_texts=[r.chunk_text for r in chunk_rows],
        )
        db.commit()

        in_corpus_total = 0
        top1_hits = 0
        top3_hits = 0
        out_of_corpus_rejected = 0

        for query, expected_page in benchmark_queries:
            hits, best_sim = test_env["retrieval"].search_evidence(
                db=db,
                query_text=query,
                user_id=user.id,
                document_ids=[doc.id],
                top_k=3,
                min_similarity=0.25,
            )
            if expected_page is not None:
                in_corpus_total += 1
                if hits and hits[0].page_number == expected_page:
                    top1_hits += 1
                if any(h.page_number == expected_page for h in hits):
                    top3_hits += 1
            else:
                # For out-of-corpus query, expect either 0 hits above threshold or low similarity
                if len(hits) == 0 or best_sim < 0.35:
                    out_of_corpus_rejected += 1

        top1_precision = top1_hits / in_corpus_total
        top3_precision = top3_hits / in_corpus_total
        print(
            f"\n[Benchmark] Top-1 Page Precision: {top1_hits}/{in_corpus_total} ({top1_precision:.0%}), "
            f"Top-3 Page Recall: {top3_hits}/{in_corpus_total} ({top3_precision:.0%}), "
            f"Out-of-corpus rejected: {out_of_corpus_rejected}/1"
        )
        assert top1_precision >= 0.8
        assert top3_precision == 1.0
        assert out_of_corpus_rejected == 1
