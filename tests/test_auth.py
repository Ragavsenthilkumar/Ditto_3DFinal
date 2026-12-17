"""Email/password authentication, session cookie, CSRF, and user isolation tests."""

import io
from datetime import datetime, timedelta, timezone

from PIL import Image


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (128, 128), color=(100, 140, 200)).save(buf, format="PNG")
    return buf.getvalue()


def test_instant_register_login_csrf_and_logout_flow(anon_client):
    # 1. Invalid email and weak password rejected
    bad_email = anon_client.post(
        "/api/auth/register",
        json={"username": "Alice", "email": "not-an-email", "password": "Password123!"},
    )
    assert bad_email.status_code == 400

    weak_pw = anon_client.post(
        "/api/auth/register",
        json={"username": "Alice", "email": "alice@example.com", "password": "weak"},
    )
    assert weak_pw.status_code == 422

    # 2. Valid registration creates verified user AND signs them in directly (no OTP)
    reg = anon_client.post(
        "/api/auth/register",
        json={
            "username": "Alice",
            "email": "alice@example.com",
            "password": "Password123!",
            "accept_terms": True,
        },
    )
    assert reg.status_code == 201
    reg_body = reg.json()
    assert reg_body["user"]["email"] == "alice@example.com"
    assert reg_body["user"]["is_email_verified"] is True
    assert reg_body["user"]["session_count"] == 1
    assert reg_body["csrf_token"]

    # 3. /api/auth/me works right away after registration
    me = anon_client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"

    # 4. Duplicate registration rejected with 409
    dup = anon_client.post(
        "/api/auth/register",
        json={
            "username": "Alice Two",
            "email": "ALICE@example.com",
            "password": "Password123!",
        },
    )
    assert dup.status_code == 409

    # 5. Logout requires valid CSRF token, then clears session
    assert anon_client.post("/api/auth/logout").status_code == 403
    logout_res = anon_client.post(
        "/api/auth/logout",
        headers={"X-CSRF-Token": reg_body["csrf_token"]},
    )
    assert logout_res.status_code == 200
    assert anon_client.get("/api/auth/me").status_code == 401

    # 6. Incorrect password rejected on login
    bad_login = anon_client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword1!"},
    )
    assert bad_login.status_code == 401

    # 7. Valid email/password login succeeds and rotates CSRF token
    login = anon_client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "Password123!"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["session_count"] == 2
    refresh_res = anon_client.post(
        "/api/auth/refresh",
        headers={"X-CSRF-Token": login.json()["csrf_token"]},
    )
    assert refresh_res.status_code == 200
    assert anon_client.get("/api/auth/me").status_code == 200


def test_protected_routes_and_expired_session(anon_client):
    from app.db.database import get_session_local
    from app.db.models import UserSession

    # Unauthenticated calls fail on protected studio endpoints
    assert anon_client.get("/api/auth/me").status_code == 401
    assert anon_client.get("/api/history").status_code == 401
    assert (
        anon_client.post(
            "/api/upload",
            files={"file": ("test.png", _make_png_bytes(), "image/png")},
        ).status_code
        == 401
    )

    reg = anon_client.post(
        "/api/auth/register",
        json={"username": "Cara", "email": "cara@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    assert anon_client.get("/api/auth/me").status_code == 200

    # Force expiry in DB and confirm rejection
    with get_session_local()() as db:
        sess = db.query(UserSession).first()
        assert sess is not None
        sess.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()

    res = anon_client.get("/api/auth/me")
    assert res.status_code == 401
    assert res.json()["detail"] == "Your session has expired. Please sign in again."


def test_user_to_user_data_isolation(tmp_path, monkeypatch):
    from conftest import _build_test_app
    from fastapi.testclient import TestClient

    app = _build_test_app(tmp_path, monkeypatch)

    with TestClient(app) as c1, TestClient(app) as c2:
        r1 = c1.post(
            "/api/auth/register",
            json={"username": "User One", "email": "u1@example.com", "password": "Password123!"},
        )
        r2 = c2.post(
            "/api/auth/register",
            json={"username": "User Two", "email": "u2@example.com", "password": "Password123!"},
        )
        assert r1.status_code == 201 and r2.status_code == 201
        c1.headers.update({"X-CSRF-Token": r1.json()["csrf_token"]})
        c2.headers.update({"X-CSRF-Token": r2.json()["csrf_token"]})

        up = c1.post(
            "/api/upload",
            files={"file": ("chair.png", _make_png_bytes(), "image/png")},
        )
        assert up.status_code == 200
        upload_id = up.json()["upload_id"]

        gen = c1.post("/api/generate", json={"upload_id": upload_id, "model_name": "U1Chair"})
        assert gen.status_code == 200
        job_id = gen.json()["job_id"]

        assert c2.get("/api/history").json()["total"] == 0
        assert c2.get(f"/api/upload/{upload_id}/preview").status_code == 403
        assert c2.get(f"/api/generate/{job_id}/status").status_code == 403
        assert c2.get(f"/api/generate/{job_id}/result").status_code == 403
        assert c2.post("/api/generate", json={"upload_id": upload_id}).status_code == 403
        assert c2.delete(f"/api/history/{job_id}").status_code == 403
