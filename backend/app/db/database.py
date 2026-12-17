"""SQLAlchemy database engine, session management, and schema initialization."""

from __future__ import annotations

from functools import lru_cache
from typing import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


@lru_cache
def get_engine() -> Engine:
    """Create and cache the SQLAlchemy engine (SQLite or PostgreSQL)."""
    settings = get_settings()
    url = settings.resolved_database_url
    is_sqlite = url.startswith("sqlite")
    connect_args = {"check_same_thread": False} if is_sqlite else {}

    engine = create_engine(
        url,
        connect_args=connect_args,
        pool_pre_ping=not is_sqlite,
        future=True,
    )

    if is_sqlite:

        @event.listens_for(engine, "connect")
        def _enable_sqlite_fks(dbapi_connection, _connection_record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


@lru_cache
def get_session_local() -> sessionmaker[Session]:
    """Return a cached sessionmaker bound to the configured engine."""
    return sessionmaker(
        bind=get_engine(),
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )


def reset_db_cache() -> None:
    """Dispose and clear cached engine/sessionmaker (used in tests)."""
    try:
        if get_engine.cache_info().currsize > 0:
            get_engine().dispose()
    finally:
        get_session_local.cache_clear()
        get_engine.cache_clear()


def init_db() -> None:
    """Create database tables and apply idempotent schema migrations."""
    from sqlalchemy import inspect, text
    import app.db.models  # noqa: F401

    engine = get_engine()
    Base.metadata.create_all(bind=engine)

    # Idempotent column migration for existing databases
    inspector = inspect(engine)
    if "users" in inspector.get_table_names():
        cols = {c["name"] for c in inspector.get_columns("users")}
        if "is_email_verified" not in cols:
            with engine.begin() as conn:
                conn.execute(
                    text(
                        "ALTER TABLE users ADD COLUMN is_email_verified BOOLEAN NOT NULL DEFAULT 0"
                    )
                )
                conn.execute(
                    text(
                        "UPDATE users SET is_email_verified = 1 WHERE email = 'demo@ditto3d.studio'"
                    )
                )
        if "auth_provider" not in cols:
            with engine.begin() as conn:
                conn.execute(
                    text(
                        "ALTER TABLE users ADD COLUMN auth_provider VARCHAR(32) NOT NULL DEFAULT 'local'"
                    )
                )
        if "google_sub" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE users ADD COLUMN google_sub VARCHAR(255)"))
                conn.execute(
                    text(
                        "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_google_sub ON users (google_sub)"
                    )
                )


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a database session."""
    SessionLocal = get_session_local()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
