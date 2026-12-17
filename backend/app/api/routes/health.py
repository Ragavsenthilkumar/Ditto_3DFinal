"""Health and hardware status routes."""

from fastapi import APIRouter, Depends

from app.config import detect_compute_device
from app.dependencies import AppContainer, get_container

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health_check(container: AppContainer = Depends(get_container)) -> dict:
    return {
        "status": "ok",
        "app": container.settings.app_name,
        "env": container.settings.env,
        "hardware": detect_compute_device(container.settings.device),
    }
