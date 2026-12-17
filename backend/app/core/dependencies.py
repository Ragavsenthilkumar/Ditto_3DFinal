"""FastAPI dependency providers for shared services and authentication."""

from functools import lru_cache

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.paths import StoragePaths
from app.db.database import get_db
from app.db.models import User
from app.services.auth_service import AuthError, AuthService, AuthenticatedSession
from app.services.history_service import HistoryService
from app.services.image_service import ImageService
from app.services.job_service import JobService


@lru_cache
def get_storage_paths() -> StoragePaths:
    return StoragePaths()


@lru_cache
def get_image_service() -> ImageService:
    return ImageService(paths=get_storage_paths())


@lru_cache
def get_history_service() -> HistoryService:
    return HistoryService(paths=get_storage_paths())


@lru_cache
def get_job_service() -> JobService:
    return JobService(
        paths=get_storage_paths(),
        history_service=get_history_service(),
        image_service=get_image_service(),
    )


@lru_cache
def get_auth_service() -> AuthService:
    return AuthService(settings=get_settings())


def get_current_session(
    request: Request,
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedSession:
    """Validate the HttpOnly session cookie and return the authenticated session."""
    raw_token = request.cookies.get(settings.DITTO3D_AUTH_COOKIE_NAME)
    try:
        return auth_service.authenticate_session(db, raw_token)
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


def get_current_user(
    auth: AuthenticatedSession = Depends(get_current_session),
) -> User:
    """Return the authenticated User ORM model."""
    return auth.user


def require_csrf(
    request: Request,
    auth: AuthenticatedSession,
    auth_service: AuthService,
    settings: Settings,
) -> None:
    """Enforce double-submit CSRF verification."""
    cookie_csrf = request.cookies.get(settings.DITTO3D_CSRF_COOKIE_NAME)
    header_csrf = request.headers.get("X-CSRF-Token")
    try:
        auth_service.verify_csrf(auth.session, cookie_csrf, header_csrf)
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


def get_csrf_protected_user(
    request: Request,
    auth: AuthenticatedSession = Depends(get_current_session),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> User:
    """Authenticate user AND verify X-CSRF-Token on mutating endpoints."""
    require_csrf(request, auth, auth_service, settings)
    return auth.user
