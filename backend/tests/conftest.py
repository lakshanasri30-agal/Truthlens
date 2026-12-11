"""Pytest fixtures and test database setup for TruthLens."""

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.database.session import Base, get_db
from app.services.retrieval_service import RetrievalService
import app.api.documents as documents_api_module
import app.services.report_generator as report_generator_module
from main import app


@pytest.fixture()
def test_env(tmp_path: Path, monkeypatch):
    """Provide isolated SQLite DB, uploads dir, and FAISS index per test."""
    db_path = tmp_path / "test_truthlens.db"
    uploads_dir = tmp_path / "uploads"
    faiss_dir = tmp_path / "faiss_index"
    uploads_dir.mkdir(parents=True, exist_ok=True)
    faiss_dir.mkdir(parents=True, exist_ok=True)

    engine = create_engine(
        f"sqlite:///{db_path.as_posix()}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    settings = get_settings()
    monkeypatch.setattr(settings, "UPLOAD_DIR", uploads_dir)
    monkeypatch.setattr(settings, "FAISS_DIR", faiss_dir)
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")

    isolated_retrieval = RetrievalService(index_path=faiss_dir / "test.index")
    monkeypatch.setattr(documents_api_module, "get_retrieval_service", lambda: isolated_retrieval)
    monkeypatch.setattr(report_generator_module, "get_retrieval_service", lambda: isolated_retrieval)

    with TestClient(app) as client:
        yield {
            "client": client,
            "SessionLocal": TestingSessionLocal,
            "uploads_dir": uploads_dir,
            "faiss_dir": faiss_dir,
            "retrieval": isolated_retrieval,
            "settings": settings,
        }

    app.dependency_overrides.clear()
    engine.dispose()
