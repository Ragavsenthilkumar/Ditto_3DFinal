"""Read-only SQLAlchemy connection to the Ditto3D users table for admin analytics."""

from __future__ import annotations

from datetime import datetime
from functools import lru_cache
from typing import Generator

from sqlalchemy import Boolean, DateTime, Integer, String, create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

from app.config import get_admin_settings


class AdminBase(DeclarativeBase):
    """Declarative base for read-only user activity reflection."""


class UserRecord(AdminBase):
    """Read-only ORM mapping of the Ditto3D `users` table (never exposes password_hash)."""

    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    username: Mapped[str] = mapped_column(String(80), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False)
    session_count: Mapped[int] = mapped_column(Integer, nullable=False)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


@lru_cache
def get_admin_engine() -> Engine:
    settings = get_admin_settings()
    url = settings.resolved_database_url
    is_sqlite = url.startswith("sqlite")
    connect_args = {"check_same_thread": False} if is_sqlite else {}
    return create_engine(
        url,
        connect_args=connect_args,
        pool_pre_ping=not is_sqlite,
        future=True,
    )


@lru_cache
def get_admin_session_local() -> sessionmaker[Session]:
    return sessionmaker(
        bind=get_admin_engine(),
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )


def reset_admin_db_cache() -> None:
    try:
        if get_admin_engine.cache_info().currsize > 0:
            get_admin_engine().dispose()
    finally:
        get_admin_session_local.cache_clear()
        get_admin_engine.cache_clear()


def get_admin_db() -> Generator[Session, None, None]:
    SessionLocal = get_admin_session_local()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
