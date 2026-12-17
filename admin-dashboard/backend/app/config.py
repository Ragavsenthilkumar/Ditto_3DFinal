"""Configuration for the independent Ditto3D Admin Logs Backend."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

ADMIN_BACKEND_ROOT = Path(__file__).resolve().parents[1]
PROJECT_ROOT = ADMIN_BACKEND_ROOT.parents[1]


class AdminSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ADMIN_BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ADMIN_APP_NAME: str = "Ditto3D Admin Logs"
    ADMIN_HOST: str = "127.0.0.1"
    ADMIN_PORT: int = 8001
    ADMIN_CORS_ORIGINS: str = "http://localhost:5174,http://127.0.0.1:5174"

    ADMIN_USERNAME: str = "admin"
    ADMIN_PASSWORD: str = "DittoAdmin@2026!"
    ADMIN_PASSWORD_HASH: str = ""

    ADMIN_SESSION_TTL_HOURS: int = 8
    ADMIN_COOKIE_SECURE: bool = False
    ADMIN_AUTH_COOKIE_NAME: str = "ditto3d_admin_session"
    ADMIN_CSRF_COOKIE_NAME: str = "ditto3d_admin_csrf"

    ADMIN_DATABASE_URL: str = ""

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.ADMIN_CORS_ORIGINS.split(",") if o.strip()]

    @property
    def resolved_database_url(self) -> str:
        if self.ADMIN_DATABASE_URL.strip():
            return self.ADMIN_DATABASE_URL.strip()
        db_path = PROJECT_ROOT / "storage" / "ditto3d.db"
        db_path.parent.mkdir(parents=True, exist_ok=True)
        return f"sqlite:///{db_path.as_posix()}"


@lru_cache
def get_admin_settings() -> AdminSettings:
    return AdminSettings()
