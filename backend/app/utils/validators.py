"""Input validation helpers for images and identifiers."""

from pathlib import Path
import re

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}
SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_filename(filename: str) -> str:
    """Return a safe filename without path traversal components."""
    base = Path(filename or "image.png").name
    cleaned = SAFE_FILENAME_RE.sub("_", base).strip("._")
    if not cleaned:
        cleaned = "upload.png"
    return cleaned


def validate_image_extension(filename: str) -> str:
    """Validate that the uploaded file has a supported image extension."""
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValueError(
            f"Unsupported image format '{ext}'. Supported formats: JPG, JPEG, PNG."
        )
    return ext
