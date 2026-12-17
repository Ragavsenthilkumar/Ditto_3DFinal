"""Argon2id email/password authentication and server-side session management."""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Optional

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.models import User, UserSession
from app.utils.logger import get_logger

logger = get_logger("ditto3d.auth")

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


class AuthError(Exception):
    """Domain authentication error with HTTP status and user-safe message."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        self.message = message
        self.status_code = status_code
        super().__init__(message)


@dataclass
class AuthenticatedSession:
    user: User
    session: UserSession


@dataclass
class IssuedTokens:
    raw_session_token: str
    raw_csrf_token: str
    expires_at: datetime
    max_age_seconds: Optional[int]


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


class AuthService:
    """Handles registration, Argon2id sign-in, CSRF verification, and session lifecycle."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()
        self._hasher = PasswordHasher()

    @staticmethod
    def validate_email_syntax(email: str) -> str:
        normalized = email.strip().lower()
        if not normalized or len(normalized) > 255 or not EMAIL_RE.match(normalized):
            raise AuthError("Please enter a valid email address.", status_code=400)
        return normalized

    @staticmethod
    def validate_username(username: str) -> str:
        cleaned = username.strip()
        if len(cleaned) < 2 or len(cleaned) > 80:
            raise AuthError(
                "Name must be between 2 and 80 characters.", status_code=400
            )
        return cleaned

    @staticmethod
    def validate_password_strength(password: str) -> None:
        if len(password) < 8 or len(password) > 128:
            raise AuthError(
                "Password must be between 8 and 128 characters.", status_code=400
            )
        has_upper = any(c.isupper() for c in password)
        has_lower = any(c.islower() for c in password)
        has_num_or_sym = any(c.isdigit() or not c.isalnum() for c in password)
        if not (has_upper and has_lower and has_num_or_sym):
            raise AuthError(
                "Password must include uppercase, lowercase, and at least one number or symbol.",
                status_code=400,
            )

    def _create_session_for_user(
        self, db: Session, user: User, remember_me: bool = True
    ) -> tuple[User, UserSession, IssuedTokens]:
        now = _utc_now()
        user.session_count += 1
        user.last_login_at = now

        raw_token = secrets.token_urlsafe(32)
        raw_csrf = secrets.token_urlsafe(24)
        ttl = (
            timedelta(days=self.settings.DITTO3D_REMEMBER_ME_DAYS)
            if remember_me
            else timedelta(hours=self.settings.DITTO3D_SESSION_TTL_HOURS)
        )
        expires_at = now + ttl
        max_age_seconds = int(ttl.total_seconds()) if remember_me else None

        session = UserSession(
            user_id=user.id,
            token_hash=_hash_token(raw_token),
            csrf_token_hash=_hash_token(raw_csrf),
            expires_at=expires_at,
            created_at=now,
            last_seen_at=now,
        )
        db.add(session)
        db.commit()
        db.refresh(user)
        db.refresh(session)

        logger.info("Authenticated session issued for user id=%s session_id=%s", user.id, session.id)
        return user, session, IssuedTokens(
            raw_session_token=raw_token,
            raw_csrf_token=raw_csrf,
            expires_at=expires_at,
            max_age_seconds=max_age_seconds,
        )

    def register_user(
        self,
        db: Session,
        username: str,
        email: str,
        password: str,
        accept_terms: bool = True,
        remember_me: bool = True,
    ) -> tuple[User, UserSession, IssuedTokens]:
        if not accept_terms:
            raise AuthError(
                "Please accept the Terms of Service and Privacy Policy to continue.",
                status_code=400,
            )

        clean_name = self.validate_username(username)
        clean_email = self.validate_email_syntax(email)
        self.validate_password_strength(password)

        existing = db.query(User).filter(User.email == clean_email).first()
        if existing is not None:
            raise AuthError(
                "This email already has an account. Please sign in instead.",
                status_code=409,
            )

        user = User(
            username=clean_name,
            email=clean_email,
            password_hash=self._hasher.hash(password),
            auth_provider="local",
            is_email_verified=True,
            is_active=True,
            session_count=0,
        )
        db.add(user)
        db.flush()

        logger.info("Created new user account id=%s", user.id)
        return self._create_session_for_user(db, user, remember_me=remember_me)

    def login_user(
        self, db: Session, email: str, password: str, remember_me: bool = True
    ) -> tuple[User, UserSession, IssuedTokens]:
        clean_email = self.validate_email_syntax(email)
        if not password:
            raise AuthError("The email or password is incorrect.", status_code=401)

        user = db.query(User).filter(User.email == clean_email).first()
        if user is None:
            raise AuthError("The email or password is incorrect.", status_code=401)

        if not user.is_active:
            raise AuthError(
                "This account has been deactivated. Please contact support.",
                status_code=403,
            )

        try:
            self._hasher.verify(user.password_hash, password)
        except (VerifyMismatchError, InvalidHashError) as exc:
            logger.warning("Failed sign-in attempt for user id=%s", user.id)
            raise AuthError(
                "The email or password is incorrect.", status_code=401
            ) from exc

        if not user.is_email_verified:
            user.is_email_verified = True

        if self._hasher.check_needs_rehash(user.password_hash):
            user.password_hash = self._hasher.hash(password)

        return self._create_session_for_user(db, user, remember_me=remember_me)

    def authenticate_session(
        self, db: Session, raw_session_token: Optional[str]
    ) -> AuthenticatedSession:
        if not raw_session_token:
            raise AuthError("Please sign in to continue.", status_code=401)

        token_hash = _hash_token(raw_session_token)
        session = (
            db.query(UserSession)
            .filter(UserSession.token_hash == token_hash)
            .first()
        )
        if session is None:
            raise AuthError(
                "Your session has expired. Please sign in again.", status_code=401
            )

        now = _utc_now()
        if session.revoked_at is not None or _as_utc(session.expires_at) <= now:
            raise AuthError(
                "Your session has expired. Please sign in again.", status_code=401
            )

        user = db.query(User).filter(User.id == session.user_id).first()
        if user is None or not user.is_active:
            raise AuthError(
                "Your session has expired. Please sign in again.", status_code=401
            )

        session.last_seen_at = now
        db.commit()
        return AuthenticatedSession(user=user, session=session)

    def verify_csrf(
        self,
        session: UserSession,
        cookie_csrf: Optional[str],
        header_csrf: Optional[str],
    ) -> None:
        if not cookie_csrf or not header_csrf:
            raise AuthError(
                "Security verification failed. Please refresh the page and try again.",
                status_code=403,
            )
        if not hmac.compare_digest(cookie_csrf, header_csrf):
            raise AuthError(
                "Security verification failed. Please refresh the page and try again.",
                status_code=403,
            )
        if not hmac.compare_digest(_hash_token(header_csrf), session.csrf_token_hash):
            raise AuthError(
                "Security verification failed. Please refresh the page and try again.",
                status_code=403,
            )

    def refresh_session(self, db: Session, session: UserSession) -> IssuedTokens:
        now = _utc_now()
        raw_token = secrets.token_urlsafe(32)
        raw_csrf = secrets.token_urlsafe(24)
        ttl = timedelta(hours=self.settings.DITTO3D_SESSION_TTL_HOURS)
        expires_at = now + ttl

        session.token_hash = _hash_token(raw_token)
        session.csrf_token_hash = _hash_token(raw_csrf)
        session.expires_at = expires_at
        session.last_seen_at = now
        db.commit()
        db.refresh(session)

        return IssuedTokens(
            raw_session_token=raw_token,
            raw_csrf_token=raw_csrf,
            expires_at=expires_at,
            max_age_seconds=int(ttl.total_seconds()),
        )

    def revoke_session(self, db: Session, session: UserSession) -> None:
        session.revoked_at = _utc_now()
        db.commit()
        logger.info("Revoked session id=%s user_id=%s", session.id, session.user_id)
