"""Health and hardware diagnostics endpoint."""

from fastapi import APIRouter

from app.core.config import get_settings
from app.models.loader import get_model_loader
from app.schemas.responses import HealthResponse

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """Return backend, Python, PyTorch, CUDA, and TripoSR checkpoint status."""
    settings = get_settings()
    status = get_model_loader().get_status()
    return HealthResponse(
        status="ok",
        app_name=settings.APP_NAME,
        python_version=status.python_version,
        torch_installed=status.torch_installed,
        torch_version=status.torch_version,
        cuda_available=status.cuda_available,
        gpu_name=status.gpu_name,
        triposr_repo_available=status.triposr_repo_available,
        model_checkpoint_status=status.model_checkpoint_status,
        torchmcubes_available=status.torchmcubes_available,
        rembg_available=status.rembg_available,
    )
