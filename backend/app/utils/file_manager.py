"""Safe file management helpers for Ditto3D."""

import shutil
from pathlib import Path


def safe_remove_tree(path: Path) -> bool:
    """Safely remove a directory tree if it exists."""
    if path.exists() and path.is_dir():
        shutil.rmtree(path)
        return True
    return False


def safe_remove_file(path: Path) -> bool:
    """Safely remove a file if it exists."""
    if path.exists() and path.is_file():
        path.unlink()
        return True
    return False


def file_size_mb(path: Path) -> float:
    """Return file size in megabytes rounded to 3 decimal places."""
    if not path.exists():
        return 0.0
    return round(path.stat().st_size / (1024 * 1024), 3)
