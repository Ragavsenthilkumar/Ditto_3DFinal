"""Image validation, storage, and background removal service."""

from __future__ import annotations

import json
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from PIL import Image, UnidentifiedImageError

from app.core.config import Settings, get_settings
from app.core.paths import StoragePaths
from app.utils.validators import sanitize_filename, validate_image_extension


@dataclass
class StoredUpload:
    upload_id: str
    filename: str
    file_path: Path
    size_bytes: int
    width: int
    height: int
    format: str


class ImageService:
    """Handles uploaded product image validation, storage, and optional rembg preprocessing."""

    def __init__(
        self,
        settings: Optional[Settings] = None,
        paths: Optional[StoragePaths] = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.paths = paths or StoragePaths()

    def save_upload(
        self, filename: str, content: bytes, user_id: Optional[str] = None
    ) -> StoredUpload:
        """Validate and persist an uploaded image."""
        if not content:
            raise ValueError("Uploaded file is empty.")

        if len(content) > self.settings.max_upload_bytes:
            raise ValueError(
                f"File exceeds maximum size of {self.settings.DITTO3D_MAX_UPLOAD_MB} MB."
            )

        validate_image_extension(filename)
        safe_name = sanitize_filename(filename)
        upload_id = uuid.uuid4().hex[:12]
        dest_dir = self.paths.upload_dir(upload_id)
        dest_path = dest_dir / safe_name
        dest_path.write_bytes(content)
        if user_id is not None:
            (dest_dir / "owner.json").write_text(
                json.dumps({"user_id": user_id}), encoding="utf-8"
            )

        try:
            with Image.open(dest_path) as img:
                img.verify()
            with Image.open(dest_path) as img:
                width, height = img.size
                fmt = img.format or Path(safe_name).suffix.lstrip(".").upper()
        except (UnidentifiedImageError, OSError) as exc:
            dest_path.unlink(missing_ok=True)
            raise ValueError(f"Invalid or corrupted image file: {exc}") from exc

        if width < 64 or height < 64:
            dest_path.unlink(missing_ok=True)
            raise ValueError(
                f"Image resolution ({width}x{height}) is too small. Minimum is 64x64."
            )

        return StoredUpload(
            upload_id=upload_id,
            filename=safe_name,
            file_path=dest_path,
            size_bytes=len(content),
            width=width,
            height=height,
            format=fmt,
        )

    def get_upload_image_path(self, upload_id: str) -> Path:
        """Locate the stored image file for a given upload_id."""
        upload_dir = self.paths.upload_dir(upload_id)
        candidates = [
            p
            for p in upload_dir.iterdir()
            if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png"}
        ]
        if not candidates:
            raise FileNotFoundError(f"No uploaded image found for upload_id '{upload_id}'.")
        return candidates[0]

    def get_upload_owner(self, upload_id: str) -> Optional[str]:
        """Return the owner user_id for an upload, or None if missing."""
        safe_id = self.paths._sanitize_id(upload_id)
        owner_file = self.paths.uploads / safe_id / "owner.json"
        if not owner_file.is_file():
            return None
        try:
            data = json.loads(owner_file.read_text(encoding="utf-8"))
            return data.get("user_id")
        except Exception:
            return None

    @staticmethod
    def remove_background(input_path: Path, output_path: Path) -> Path:
        """Remove background using rembg and save RGBA PNG."""
        from rembg import remove

        with Image.open(input_path) as img:
            rgba = remove(img.convert("RGBA"))
            output_path.parent.mkdir(parents=True, exist_ok=True)
            rgba.save(output_path, format="PNG")
        return output_path
