"""Structured logging utility for Ditto3D."""

import logging
import sys
from pathlib import Path


def get_logger(name: str = "ditto3d") -> logging.Logger:
    """Return a configured logger for Ditto3D."""
    logger = logging.getLogger(name)
    if not logger.handlers:
        logger.setLevel(logging.INFO)
        handler = logging.StreamHandler(sys.stdout)
        formatter = logging.Formatter(
            "%(asctime)s [%(levelname)s] %(name)s: %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )
        handler.setFormatter(formatter)
        logger.addHandler(handler)
    return logger


def write_job_log(log_path: Path, content: str) -> None:
    """Persist per-job execution logs safely."""
    log_path.parent.mkdir(parents=True, exist_ok=True)
    log_path.write_text(content, encoding="utf-8")
