"""Safe storage path helpers for Ditto3D."""

from pathlib import Path
from app.core.config import get_settings


class StoragePaths:
    """Manages structured storage directories without exposing raw server paths."""

    def __init__(self, root: Path | None = None) -> None:
        self.root = (root or get_settings().resolved_storage_dir).resolve()
        self.uploads = self.root / "uploads"
        self.generated = self.root / "generated"
        self.archives = self.root / "archives"
        self.reports = self.root / "reports"
        self.ensure_dirs()

    def ensure_dirs(self) -> None:
        for directory in (
            self.root,
            self.uploads,
            self.generated,
            self.archives,
            self.reports,
        ):
            directory.mkdir(parents=True, exist_ok=True)

    def upload_dir(self, upload_id: str) -> Path:
        safe_id = self._sanitize_id(upload_id)
        path = self.uploads / safe_id
        path.mkdir(parents=True, exist_ok=True)
        return path

    def generation_dir(self, job_id: str) -> Path:
        safe_id = self._sanitize_id(job_id)
        path = self.generated / safe_id
        path.mkdir(parents=True, exist_ok=True)
        return path

    def archive_path(self, batch_id: str) -> Path:
        safe_id = self._sanitize_id(batch_id)
        return self.archives / f"Ditto3D_{safe_id}.zip"

    def report_path(self, batch_id: str) -> Path:
        safe_id = self._sanitize_id(batch_id)
        return self.reports / f"Ditto3D_report_{safe_id}.json"

    @staticmethod
    def _sanitize_id(identifier: str) -> str:
        cleaned = "".join(c for c in identifier if c.isalnum() or c in ("-", "_"))
        if not cleaned or cleaned != identifier:
            raise ValueError("Invalid identifier format.")
        return cleaned
