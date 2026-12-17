"""Generation history listing and deletion endpoints."""

from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import (
    get_csrf_protected_user,
    get_current_user,
    get_history_service,
)
from app.db.models import User
from app.schemas.responses import HistoryListResponse
from app.services.history_service import HistoryService

router = APIRouter(prefix="/api", tags=["history"])


@router.get("/history", response_model=HistoryListResponse)
def list_history(
    current_user: User = Depends(get_current_user),
    history_service: HistoryService = Depends(get_history_service),
) -> HistoryListResponse:
    """Return previously generated 3D models owned by the current user."""
    return history_service.list_history(user_id=current_user.id)


@router.delete("/history/{job_id}")
def delete_history_item(
    job_id: str,
    current_user: User = Depends(get_csrf_protected_user),
    history_service: HistoryService = Depends(get_history_service),
) -> dict:
    """Safely delete a generation record and its stored files owned by the current user."""
    try:
        deleted = history_service.delete_generation(job_id, user_id=current_user.id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not deleted:
        raise HTTPException(status_code=404, detail=f"Generation '{job_id}' not found.")
    return {"deleted": True, "job_id": job_id}
