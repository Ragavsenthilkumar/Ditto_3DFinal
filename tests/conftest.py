"""Pytest configuration for Ditto3D backend tests."""

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


def _build_test_app(tmp_path, monkeypatch):
    monkeypatch.setenv("DITTO3D_STORAGE_DIR", str(tmp_path / "storage"))
    monkeypatch.setenv("DITTO3D_DATABASE_URL", "")

    from app.core.config import get_settings
    from app.core.dependencies import (
        get_auth_service,
        get_history_service,
        get_image_service,
        get_job_service,
        get_storage_paths,
    )
    from app.db.database import reset_db_cache
    from app.services.rate_limit import rate_limiter

    rate_limiter.reset()
    reset_db_cache()
    get_settings.cache_clear()
    get_storage_paths.cache_clear()
    get_image_service.cache_clear()
    get_history_service.cache_clear()
    get_job_service.cache_clear()
    get_auth_service.cache_clear()

    from app.main import create_app

    return create_app()


@pytest.fixture()
def anon_client(tmp_path, monkeypatch):
    """Create an unauthenticated FastAPI TestClient."""
    app = _build_test_app(tmp_path, monkeypatch)
    with TestClient(app) as test_client:
        yield test_client
    from app.db.database import reset_db_cache

    reset_db_cache()


@pytest.fixture()
def client(tmp_path, monkeypatch):
    """Create an authenticated FastAPI TestClient."""
    app = _build_test_app(tmp_path, monkeypatch)
    with TestClient(app) as test_client:
        reg = test_client.post(
            "/api/auth/register",
            json={
                "username": "Test Designer",
                "email": "designer@example.com",
                "password": "Password123!",
                "accept_terms": True,
            },
        )
        assert reg.status_code == 201
        csrf_token = reg.json()["csrf_token"]
        test_client.headers.update({"X-CSRF-Token": csrf_token})
        yield test_client
    from app.db.database import reset_db_cache

    reset_db_cache()
