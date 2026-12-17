"""Centralized configuration loaded from environment variables and .env."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_ROOT.parent


class Settings(BaseSettings):
    """Application settings for Ditto3D."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Branding
    APP_NAME: str = "Ditto3D"
    APP_VERSION: str = "1.0.0"

    # Compute & Model
    DITTO3D_DEVICE: str = "auto"
    DITTO3D_MODEL_DIR: str = "stabilityai/TripoSR"
    DITTO3D_TRIPOSR_DIR: str = str(BACKEND_ROOT / "third_party" / "TripoSR")
    DITTO3D_STORAGE_DIR: str = str(PROJECT_ROOT / "storage")

    # TripoSR verified inference defaults
    DITTO3D_CHUNK_SIZE: int = 4096
    DITTO3D_MC_RESOLUTION: int = 256
    DITTO3D_FOREGROUND_RATIO: float = 0.85

    # Server & Security
    DITTO3D_HOST: str = "127.0.0.1"
    DITTO3D_PORT: int = 8000
    DITTO3D_FRONTEND_URL: str = "http://localhost:5173"
    DITTO3D_CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    DITTO3D_MAX_UPLOAD_MB: int = 25

    # Database & Authentication
    DITTO3D_DATABASE_URL: str = ""
    DITTO3D_SESSION_SECRET: str = "ditto3d-local-dev-secret-change-in-production"
    DITTO3D_SESSION_TTL_HOURS: int = 24
    DITTO3D_REMEMBER_ME_DAYS: int = 14
    DITTO3D_COOKIE_SECURE: bool = False
    DITTO3D_COOKIE_SAMESITE: str = "lax"
    DITTO3D_AUTH_COOKIE_NAME: str = "ditto3d_session"
    DITTO3D_CSRF_COOKIE_NAME: str = "ditto3d_csrf"

    # OTP & Email Verification
    DITTO3D_OTP_TTL_MINUTES: int = 5
    DITTO3D_OTP_RESEND_COOLDOWN_SECONDS: int = 60
    DITTO3D_OTP_MAX_ATTEMPTS: int = 5
    DITTO3D_RESET_TOKEN_TTL_MINUTES: int = 10
    DITTO3D_CHECK_MX: bool = False

    # SMTP Email Provider
    DITTO3D_EMAIL_HOST: str = ""
    DITTO3D_EMAIL_PORT: int = 587
    DITTO3D_EMAIL_USERNAME: str = ""
    DITTO3D_EMAIL_PASSWORD: str = ""
    DITTO3D_EMAIL_FROM: str = ""
    DITTO3D_EMAIL_USE_TLS: bool = True
    DITTO3D_EMAIL_USE_SSL: bool = False
    DITTO3D_DEV_CONSOLE_EMAIL: bool = True

    # Google OAuth 2.0
    DITTO3D_GOOGLE_CLIENT_ID: str = ""
    DITTO3D_GOOGLE_CLIENT_SECRET: str = ""
    DITTO3D_GOOGLE_REDIRECT_URI: str = ""
    DITTO3D_OAUTH_COOKIE_NAME: str = "ditto3d_oauth_tx"

    @property
    def google_oauth_enabled(self) -> bool:
        return bool(self.DITTO3D_GOOGLE_CLIENT_ID.strip())

    @property
    def google_oauth_redirect_enabled(self) -> bool:
        return bool(
            self.DITTO3D_GOOGLE_CLIENT_ID.strip()
            and self.DITTO3D_GOOGLE_CLIENT_SECRET.strip()
        )

    @property
    def resolved_google_redirect_uri(self) -> str:
        explicit = self.DITTO3D_GOOGLE_REDIRECT_URI.strip()
        if explicit:
            return explicit
        return f"{self.DITTO3D_FRONTEND_URL.rstrip('/')}/api/auth/google/callback"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.DITTO3D_CORS_ORIGINS.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.DITTO3D_MAX_UPLOAD_MB * 1024 * 1024

    @property
    def resolved_triposr_dir(self) -> Path:
        p = Path(self.DITTO3D_TRIPOSR_DIR)
        return p if p.is_absolute() else (BACKEND_ROOT / p).resolve()

    @property
    def resolved_storage_dir(self) -> Path:
        p = Path(self.DITTO3D_STORAGE_DIR)
        return p if p.is_absolute() else (BACKEND_ROOT / p).resolve()

    @property
    def weights_dir(self) -> Path:
        return BACKEND_ROOT / "weights"

    @property
    def resolved_database_url(self) -> str:
        if self.DITTO3D_DATABASE_URL.strip():
            return self.DITTO3D_DATABASE_URL.strip()
        self.resolved_storage_dir.mkdir(parents=True, exist_ok=True)
        db_path = self.resolved_storage_dir / "ditto3d.db"
        return f"sqlite:///{db_path.as_posix()}"


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
