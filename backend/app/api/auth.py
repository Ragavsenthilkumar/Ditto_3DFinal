"""Email and password authentication and session API routes."""

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.dependencies import (
    get_auth_service,
    get_current_session,
    require_csrf,
)
from app.db.database import get_db
from app.db.models import User
from app.schemas.auth import (
    AuthSessionResponse,
    LoginRequest,
    LogoutResponse,
    RegisterRequest,
    UserResponse,
)
from app.services.auth_service import (
    AuthError,
    AuthService,
    AuthenticatedSession,
    IssuedTokens,
)
from app.services.rate_limit import client_ip, rate_limiter

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _to_user_response(user: User, csrf_token: str | None = None) -> UserResponse:
    return UserResponse(
        id=user.id,
        username=user.username,
        email=user.email,
        is_email_verified=user.is_email_verified,
        is_active=user.is_active,
        session_count=user.session_count,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
        csrf_token=csrf_token,
    )


def _set_auth_cookies(
    response: Response, issued: IssuedTokens, settings: Settings
) -> None:
    response.set_cookie(
        key=settings.DITTO3D_AUTH_COOKIE_NAME,
        value=issued.raw_session_token,
        max_age=issued.max_age_seconds,
        httponly=True,
        secure=settings.DITTO3D_COOKIE_SECURE,
        samesite=settings.DITTO3D_COOKIE_SAMESITE,
        path="/",
    )
    response.set_cookie(
        key=settings.DITTO3D_CSRF_COOKIE_NAME,
        value=issued.raw_csrf_token,
        max_age=issued.max_age_seconds,
        httponly=False,
        secure=settings.DITTO3D_COOKIE_SECURE,
        samesite=settings.DITTO3D_COOKIE_SAMESITE,
        path="/",
    )


def _clear_auth_cookies(response: Response, settings: Settings) -> None:
    response.delete_cookie(key=settings.DITTO3D_AUTH_COOKIE_NAME, path="/")
    response.delete_cookie(key=settings.DITTO3D_CSRF_COOKIE_NAME, path="/")


@router.post("/register", response_model=AuthSessionResponse, status_code=201)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    """Create a Ditto3D account immediately and issue HttpOnly session + CSRF cookies."""
    rate_limiter.check("register", client_ip(request), limit=10, window_seconds=300)
    try:
        user, _session, issued = auth_service.register_user(
            db,
            username=payload.username,
            email=payload.email,
            password=payload.password,
            accept_terms=payload.accept_terms,
            remember_me=payload.remember_me,
        )
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    _set_auth_cookies(response, issued, settings)
    return AuthSessionResponse(
        message="Account created successfully.",
        user=_to_user_response(user),
        csrf_token=issued.raw_csrf_token,
    )


@router.post("/login", response_model=AuthSessionResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    """Authenticate an existing account and issue HttpOnly session + CSRF cookies."""
    rate_limiter.check("login", client_ip(request), limit=15, window_seconds=300)
    try:
        user, _session, issued = auth_service.login_user(
            db,
            email=payload.email,
            password=payload.password,
            remember_me=payload.remember_me,
        )
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    _set_auth_cookies(response, issued, settings)
    return AuthSessionResponse(
        message="Signed in successfully.",
        user=_to_user_response(user),
        csrf_token=issued.raw_csrf_token,
    )


@router.post("/logout", response_model=LogoutResponse)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    auth: AuthenticatedSession = Depends(get_current_session),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> LogoutResponse:
    """Revoke the current server session and clear cookies."""
    require_csrf(request, auth, auth_service, settings)
    auth_service.revoke_session(db, auth.session)
    _clear_auth_cookies(response, settings)
    return LogoutResponse(message="Signed out successfully.")


@router.get("/me", response_model=UserResponse)
def me(
    request: Request,
    auth: AuthenticatedSession = Depends(get_current_session),
    settings: Settings = Depends(get_settings),
) -> UserResponse:
    """Return the currently authenticated user."""
    csrf_token = request.cookies.get(settings.DITTO3D_CSRF_COOKIE_NAME)
    return _to_user_response(auth.user, csrf_token=csrf_token)


@router.post("/refresh", response_model=AuthSessionResponse)
def refresh(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    auth: AuthenticatedSession = Depends(get_current_session),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    """Rotate the session token and extend expiration."""
    require_csrf(request, auth, auth_service, settings)
    issued = auth_service.refresh_session(db, auth.session)
    _set_auth_cookies(response, issued, settings)
    return AuthSessionResponse(
        message="Session refreshed.",
        user=_to_user_response(auth.user),
        csrf_token=issued.raw_csrf_token,
    )
