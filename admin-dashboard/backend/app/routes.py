"""Administrative authentication and read-only user activity endpoints."""

from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, or_
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.auth import (
    AdminAuthService,
    AdminSession,
    get_admin_auth_service,
    get_current_admin,
    require_admin_csrf,
)
from app.config import AdminSettings, get_admin_settings
from app.db import UserRecord, get_admin_db

router = APIRouter(prefix="/api/admin", tags=["admin"])


class AdminLoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=80)
    password: str = Field(..., min_length=1, max_length=128)


class AdminProfileResponse(BaseModel):
    username: str


class AdminStatsResponse(BaseModel):
    total_users: int
    total_sessions: int
    active_users: int


class AdminUserItem(BaseModel):
    id: str
    username: str
    email: str
    created_at: datetime
    session_count: int
    last_login_at: Optional[datetime] = None
    is_active: bool


class AdminUsersPageResponse(BaseModel):
    total: int
    page: int
    page_size: int
    total_pages: int
    items: List[AdminUserItem]


@router.post("/auth/login", response_model=AdminProfileResponse)
def admin_login(
    payload: AdminLoginRequest,
    response: Response,
    auth_service: AdminAuthService = Depends(get_admin_auth_service),
    settings: AdminSettings = Depends(get_admin_settings),
) -> AdminProfileResponse:
    raw_token, raw_csrf, session = auth_service.login(
        payload.username, payload.password
    )
    max_age = settings.ADMIN_SESSION_TTL_HOURS * 3600
    response.set_cookie(
        key=settings.ADMIN_AUTH_COOKIE_NAME,
        value=raw_token,
        max_age=max_age,
        httponly=True,
        secure=settings.ADMIN_COOKIE_SECURE,
        samesite="lax",
        path="/",
    )
    response.set_cookie(
        key=settings.ADMIN_CSRF_COOKIE_NAME,
        value=raw_csrf,
        max_age=max_age,
        httponly=False,
        secure=settings.ADMIN_COOKIE_SECURE,
        samesite="lax",
        path="/",
    )
    return AdminProfileResponse(username=session.username)


@router.post("/auth/logout")
def admin_logout(
    response: Response,
    admin: AdminSession = Depends(require_admin_csrf),
    auth_service: AdminAuthService = Depends(get_admin_auth_service),
    settings: AdminSettings = Depends(get_admin_settings),
) -> dict:
    auth_service.revoke(admin)
    response.delete_cookie(key=settings.ADMIN_AUTH_COOKIE_NAME, path="/")
    response.delete_cookie(key=settings.ADMIN_CSRF_COOKIE_NAME, path="/")
    return {"message": "Logged out."}


@router.get("/auth/me", response_model=AdminProfileResponse)
def admin_me(admin: AdminSession = Depends(get_current_admin)) -> AdminProfileResponse:
    return AdminProfileResponse(username=admin.username)


@router.get("/stats", response_model=AdminStatsResponse)
def admin_stats(
    _admin: AdminSession = Depends(get_current_admin),
    db: Session = Depends(get_admin_db),
) -> AdminStatsResponse:
    try:
        total_users = db.query(func.count(UserRecord.id)).scalar() or 0
        total_sessions = db.query(func.coalesce(func.sum(UserRecord.session_count), 0)).scalar() or 0
        active_users = (
            db.query(func.count(UserRecord.id))
            .filter(UserRecord.is_active.is_(True))
            .scalar()
            or 0
        )
    except OperationalError as exc:
        raise HTTPException(
            status_code=503,
            detail="User activity database is not initialized yet.",
        ) from exc

    return AdminStatsResponse(
        total_users=int(total_users),
        total_sessions=int(total_sessions),
        active_users=int(active_users),
    )


@router.get("/users", response_model=AdminUsersPageResponse)
def admin_users(
    search: str = Query("", max_length=120),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    _admin: AdminSession = Depends(get_current_admin),
    db: Session = Depends(get_admin_db),
) -> AdminUsersPageResponse:
    try:
        query = db.query(UserRecord)
        clean_search = search.strip()
        if clean_search:
            pattern = f"%{clean_search}%"
            query = query.filter(
                or_(
                    UserRecord.username.ilike(pattern),
                    UserRecord.email.ilike(pattern),
                )
            )

        total = query.count()
        total_pages = max(1, (total + page_size - 1) // page_size)
        offset = (page - 1) * page_size

        rows = (
            query.order_by(UserRecord.created_at.desc())
            .offset(offset)
            .limit(page_size)
            .all()
        )
    except OperationalError as exc:
        raise HTTPException(
            status_code=503,
            detail="User activity database is not initialized yet.",
        ) from exc

    return AdminUsersPageResponse(
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        items=[
            AdminUserItem(
                id=row.id,
                username=row.username,
                email=row.email,
                created_at=row.created_at,
                session_count=row.session_count,
                last_login_at=row.last_login_at,
                is_active=row.is_active,
            )
            for row in rows
        ],
    )
