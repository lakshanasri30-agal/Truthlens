"""FAISS vector storage and user-scoped semantic evidence retrieval."""

import logging
from dataclasses import dataclass
from pathlib import Path
from threading import Lock
from typing import List, Optional, Tuple

import faiss
import numpy as np
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import Document, DocumentChunk
from app.services.embedding_service import EmbeddingService, get_embedding_service

logger = logging.getLogger(__name__)


@dataclass
class RetrievedEvidenceChunk:
    chunk_id: int
    document_id: int
    document_name: str
    page_number: int
    chunk_text: str
    similarity: float


class RetrievalService:
    """
    Manages a persistent FAISS IndexIDMap2(IndexFlatIP) index keyed by SQLite DocumentChunk.id.
    All retrieval queries strictly filter results to chunks owned by the requesting user and
    within their explicitly selected document IDs.
    """

    def __init__(
        self,
        index_path: Optional[Path] = None,
        embedding_service: Optional[EmbeddingService] = None,
    ) -> None:
        settings = get_settings()
        self.index_path = index_path or (settings.FAISS_DIR / "truthlens.index")
        self.embedding_service = embedding_service or get_embedding_service()
        self._lock = Lock()
        self._index: Optional[faiss.IndexIDMap2] = None

    def _create_empty_index(self, dim: int) -> faiss.IndexIDMap2:
        base = faiss.IndexFlatIP(dim)
        return faiss.IndexIDMap2(base)

    def _load_or_init_index(self) -> faiss.IndexIDMap2:
        if self._index is not None:
            return self._index

        if self.index_path.exists():
            try:
                loaded = faiss.read_index(str(self.index_path))
                if isinstance(loaded, faiss.IndexIDMap2):
                    self._index = loaded
                    return self._index
                self._index = faiss.IndexIDMap2(loaded)
                return self._index
            except Exception as exc:
                logger.warning("Failed to load FAISS index (%s); reinitializing empty index.", exc)

        dim = self.embedding_service.dimension
        self._index = self._create_empty_index(dim)
        return self._index

    def _save_index(self) -> None:
        if self._index is not None:
            self.index_path.parent.mkdir(parents=True, exist_ok=True)
            faiss.write_index(self._index, str(self.index_path))

    def add_chunks(self, chunk_ids: List[int], chunk_texts: List[str]) -> None:
        """Embed chunk texts and add them to FAISS mapped to their SQLite chunk_ids."""
        if not chunk_ids or len(chunk_ids) != len(chunk_texts):
            return

        embeddings = self.embedding_service.embed_texts(chunk_texts)
        ids_array = np.asarray(chunk_ids, dtype=np.int64)

        with self._lock:
            index = self._load_or_init_index()
            if index.d != embeddings.shape[1]:
                raise ValueError(
                    f"Embedding dimension mismatch: index={index.d}, vectors={embeddings.shape[1]}"
                )
            index.add_with_ids(embeddings, ids_array)
            self._save_index()

    def remove_chunk_ids(self, chunk_ids: List[int]) -> None:
        """Remove deleted document chunk vectors from the FAISS index."""
        if not chunk_ids:
            return
        ids_array = np.ascontiguousarray(chunk_ids, dtype=np.int64)
        with self._lock:
            index = self._load_or_init_index()
            if index.ntotal == 0:
                return
            index.remove_ids(ids_array)
            self._save_index()

    def search_evidence(
        self,
        db: Session,
        query_text: str,
        user_id: int,
        document_ids: List[int],
        top_k: int = 5,
        min_similarity: float = 0.25,
    ) -> Tuple[List[RetrievedEvidenceChunk], float]:
        """
        Retrieve top relevant document chunks for a claim.

        Returns:
            (filtered_chunks_above_threshold, highest_raw_similarity_found)
        """
        if not document_ids:
            return [], 0.0

        # Ensure index has vectors; if index is empty or missing vectors, fallback-rebuild from DB if needed
        with self._lock:
            index = self._load_or_init_index()
            ntotal = index.ntotal

        if ntotal == 0:
            return [], 0.0

        query_vec = self.embedding_service.embed_query(query_text).reshape(1, -1)

        # Fetch candidate pool large enough to accommodate user/document filtering
        candidate_k = min(max(top_k * 12, 50), ntotal)
        with self._lock:
            scores, ids = index.search(query_vec, candidate_k)

        score_by_id = {}
        candidate_ids: List[int] = []
        for raw_score, raw_id in zip(scores[0], ids[0]):
            if int(raw_id) <= 0:
                continue
            cid = int(raw_id)
            # Clamp normalized cosine similarity to [0, 1] for clean reporting
            sim = float(max(0.0, min(1.0, raw_score)))
            score_by_id[cid] = sim
            candidate_ids.append(cid)

        if not candidate_ids:
            return [], 0.0

        # Strictly filter to chunks belonging to this user and the requested document_ids
        rows = (
            db.query(DocumentChunk, Document.filename)
            .join(Document, DocumentChunk.document_id == Document.id)
            .filter(
                DocumentChunk.id.in_(candidate_ids),
                Document.user_id == user_id,
                Document.id.in_(document_ids),
                Document.processing_status == "READY",
            )
            .all()
        )

        all_candidates: List[RetrievedEvidenceChunk] = []
        for chunk, filename in rows:
            all_candidates.append(
                RetrievedEvidenceChunk(
                    chunk_id=chunk.id,
                    document_id=chunk.document_id,
                    document_name=filename,
                    page_number=chunk.page_number,
                    chunk_text=chunk.chunk_text,
                    similarity=score_by_id.get(chunk.id, 0.0),
                )
            )

        all_candidates.sort(key=lambda item: item.similarity, reverse=True)
        best_similarity = all_candidates[0].similarity if all_candidates else 0.0

        filtered = [item for item in all_candidates if item.similarity >= min_similarity][:top_k]
        return filtered, round(best_similarity, 4)


_retrieval_service: Optional[RetrievalService] = None


def get_retrieval_service() -> RetrievalService:
    global _retrieval_service
    if _retrieval_service is None:
        _retrieval_service = RetrievalService()
    return _retrieval_service
