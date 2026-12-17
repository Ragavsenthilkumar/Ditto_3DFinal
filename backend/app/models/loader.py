"""Model checkpoint discovery, hardware detection, and TripoSR initialization."""

from __future__ import annotations

import importlib.util
import sys
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from app.core.config import Settings, get_settings
from app.utils.logger import get_logger

logger = get_logger("ditto3d.loader")


@dataclass
class ModelEnvironmentStatus:
    python_version: str
    torch_installed: bool
    torch_version: Optional[str]
    cuda_available: bool
    gpu_name: Optional[str]
    resolved_device: str
    triposr_repo_available: bool
    triposr_repo_path: Path
    model_checkpoint_status: str
    model_source: str
    torchmcubes_available: bool
    rembg_available: bool


class TripoSRModelLoader:
    """Manages TripoSR repository, checkpoint availability, and device resolution."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()
        self._lock = threading.Lock()
        self._cached_model = None
        self._cached_device: Optional[str] = None

    def resolve_device(self) -> str:
        """Resolve compute device from config and CUDA availability."""
        requested = (self.settings.DITTO3D_DEVICE or "auto").strip().lower()
        try:
            import torch

            cuda_ok = torch.cuda.is_available()
        except Exception:
            cuda_ok = False

        if requested == "auto":
            return "cuda:0" if cuda_ok else "cpu"
        if requested.startswith("cuda") and not cuda_ok:
            logger.warning(
                "DITTO3D_DEVICE=%s requested, but CUDA is unavailable. Falling back to cpu.",
                requested,
            )
            return "cpu"
        return self.settings.DITTO3D_DEVICE

    def resolve_model_source(self) -> tuple[str, str]:
        """Return (model_path_or_repo_id, status_label) without forcing a download."""
        configured = self.settings.DITTO3D_MODEL_DIR.strip()
        local_weights = self.settings.weights_dir / "TripoSR"

        # 1. Explicit local directory check
        candidate = Path(configured)
        if not candidate.is_absolute():
            rel_candidate = (Path(__file__).resolve().parents[2] / candidate).resolve()
            if rel_candidate.exists():
                candidate = rel_candidate

        if candidate.exists() and candidate.is_dir():
            if (candidate / "config.yaml").is_file() and (candidate / "model.ckpt").is_file():
                return str(candidate), "ready_local"
            return str(candidate), "incomplete_local"

        # 2. Default backend/weights/TripoSR directory
        if (local_weights / "config.yaml").is_file() and (local_weights / "model.ckpt").is_file():
            return str(local_weights), "ready_local"

        # 3. Hugging Face cache check (without downloading)
        try:
            from huggingface_hub import hf_hub_download

            hf_hub_download(
                repo_id=configured,
                filename="config.yaml",
                local_files_only=True,
            )
            hf_hub_download(
                repo_id=configured,
                filename="model.ckpt",
                local_files_only=True,
            )
            return configured, "cached_huggingface"
        except Exception:
            return configured, "not_downloaded (will download on first run or via scripts/download_model.py)"

    def get_status(self) -> ModelEnvironmentStatus:
        """Inspect Python, PyTorch, CUDA, TripoSR repo, and checkpoint status."""
        torch_installed = False
        torch_version = None
        cuda_available = False
        gpu_name = None

        try:
            import torch

            torch_installed = True
            torch_version = torch.__version__
            cuda_available = torch.cuda.is_available()
            if cuda_available:
                gpu_name = torch.cuda.get_device_name(0)
        except Exception:
            pass

        triposr_dir = self.settings.resolved_triposr_dir
        triposr_ok = (triposr_dir / "run.py").is_file() and (triposr_dir / "tsr").is_dir()

        model_source, ckpt_status = self.resolve_model_source()
        torchmcubes_ok = importlib.util.find_spec("torchmcubes") is not None
        rembg_ok = importlib.util.find_spec("rembg") is not None

        return ModelEnvironmentStatus(
            python_version=sys.version.split()[0],
            torch_installed=torch_installed,
            torch_version=torch_version,
            cuda_available=cuda_available,
            gpu_name=gpu_name,
            resolved_device=self.resolve_device(),
            triposr_repo_available=triposr_ok,
            triposr_repo_path=triposr_dir,
            model_checkpoint_status=ckpt_status,
            model_source=model_source,
            torchmcubes_available=torchmcubes_ok,
            rembg_available=rembg_ok,
        )

    def ensure_ready_for_inference(self) -> ModelEnvironmentStatus:
        """Validate that TripoSR and required runtime dependencies are present."""
        status = self.get_status()
        if not status.triposr_repo_available:
            raise RuntimeError(
                f"TripoSR repository not found at {status.triposr_repo_path}. "
                "Run scripts/setup_environment.py or clone VAST-AI-Research/TripoSR."
            )
        if not status.torch_installed:
            raise RuntimeError(
                "PyTorch is not installed in the active Python environment. "
                "Run scripts/setup_environment.py to configure PyTorch and TripoSR dependencies."
            )
        if not status.torchmcubes_available:
            raise RuntimeError(
                "torchmcubes is not installed. Run scripts/setup_environment.py to build/install torchmcubes."
            )
        return status


_loader_instance: Optional[TripoSRModelLoader] = None


def get_model_loader() -> TripoSRModelLoader:
    """Return singleton TripoSRModelLoader."""
    global _loader_instance
    if _loader_instance is None:
        _loader_instance = TripoSRModelLoader()
    return _loader_instance
