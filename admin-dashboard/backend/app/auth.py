"""Independent administrator authentication with Argon2id, HttpOnly cookies, and CSRF."""

from __future__ import annotations

import hashlib
import hmac
import secrets
import threading
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from typing import Dict, Optional

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Depends, HTTPException, Request

from app.config import AdminSettings, get_admin_settings


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


@dataclass
class AdminSession:
    username: str
    token_hash: str
    csrf_hash: str
    expires_at: datetime
    revoked: bool = False


class AdminAuthService:
    """Manages independent administrator authentication and server-side sessions."""

    def __init__(self, settings: AdminSettings) -> None:
        self.settings = settings
        self._hasher = PasswordHasher()
        self._lock = threading.Lock()
        self._sessions: Dict[str, AdminSession] = {}
        self._password_hash = (
            settings.ADMIN_PASSWORD_HASH.strip()
            if settings.ADMIN_PASSWORD_HASH.strip()
            else self._hasher.hash(settings.ADMIN_PASSWORD)
        )

    def login(self, username: str, password: str) -> tuple[str, str, AdminSession]:
        clean_user = username.strip()
        if not hmac.compare_digest(clean_user, self.settings.ADMIN_USERNAME):
            raise HTTPException(
                status_code=401, detail="Invalid administrator username or password."
            )
        try:
            self._hasher.verify(self._password_hash, password)
        except (VerifyMismatchError, InvalidHashError) as exc:
            raise HTTPException(
                status_code=401, detail="Invalid administrator username or password."
            ) from exc

        raw_token = secrets.token_urlsafe(32)
        raw_csrf = secrets.token_urlsafe(24)
        session = AdminSession(
            username=clean_user,
            token_hash=_hash_token(raw_token),
            csrf_hash=_hash_token(raw_csrf),
            expires_at=_utc_now() + timedelta(hours=self.settings.ADMIN_SESSION_TTL_HOURS),
        )
        with self._lock:
            self._sessions[session.token_hash] = session
        return raw_token, raw_csrf, session

    def authenticate(self, raw_token: Optional[str]) -> AdminSession:
        if not raw_token:
            raise HTTPException(status_code=401, detail="Administrator login required.")
        token_hash = _hash_token(raw_token)
        with self._lock:
            session = self._sessions.get(token_hash)
        if session is None or session.revoked or session.expires_at <= _utc_now():
            raise HTTPException(
                status_code=401,
                detail="Your admin session has expired. Please log in again.",
            )
        return session

    def verify_csrf(
        self,
        session: AdminSession,
        cookie_csrf: Optional[str],
        header_csrf: Optional[str],
    ) -> None:
        if (
            not cookie_csrf
            or not header_csrf
            or not hmac.compare_digest(cookie_csrf, header_csrf)
            or not hmac.compare_digest(_hash_token(header_csrf), session.csrf_hash)
        ):
            raise HTTPException(
                status_code=403,
                detail="Security verification failed. Please refresh and try again.",
            )

    def revoke(self, session: AdminSession) -> None:
        with self._lock:
            session.revoked = True


@lru_cache
def get_admin_auth_service() -> AdminAuthService:
    return AdminAuthService(get_admin_settings())


def get_current_admin(
    request: Request,
    auth_service: AdminAuthService = Depends(get_admin_auth_service),
    settings: AdminSettings = Depends(get_admin_settings),
) -> AdminSession:
    raw_token = request.cookies.get(settings.ADMIN_AUTH_COOKIE_NAME)
    return auth_service.authenticate(raw_token)


def require_admin_csrf(
    request: Request,
    admin: AdminSession = Depends(get_current_admin),
    auth_service: AdminAuthService = Depends(get_admin_auth_service),
    settings: AdminSettings = Depends(get_admin_settings),
) -> AdminSession:
    cookie_csrf = request.cookies.get(settings.ADMIN_CSRF_COOKIE_NAME)
    header_csrf = request.headers.get("X-CSRF-Token")
    auth_service.verify_csrf(admin, cookie_csrf, header_csrf)
    return admin
