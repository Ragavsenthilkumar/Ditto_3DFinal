"""Single and batch 3D generation endpoints."""

from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import (
    get_csrf_protected_user,
    get_current_user,
    get_job_service,
)
from app.db.models import User
from app.schemas.generation import BatchGenerationRequest, GenerationRequest
from app.schemas.responses import BatchGenerationResponse, GenerationJobResponse
from app.services.job_service import DuplicateJobError, JobService

router = APIRouter(prefix="/api", tags=["generation"])


@router.post("/generate", response_model=GenerationJobResponse)
def start_generation(
    request: GenerationRequest,
    current_user: User = Depends(get_csrf_protected_user),
    job_service: JobService = Depends(get_job_service),
) -> GenerationJobResponse:
    """Start a background TripoSR 3D reconstruction job."""
    try:
        return job_service.submit_single_job(request, user_id=current_user.id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except DuplicateJobError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/generate/{job_id}/status", response_model=GenerationJobResponse)
def get_generation_status(
    job_id: str,
    current_user: User = Depends(get_current_user),
    job_service: JobService = Depends(get_job_service),
) -> GenerationJobResponse:
    """Return live status and processing stage for a generation job."""
    try:
        job = job_service.get_job(job_id, user_id=current_user.id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if not job:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found.")
    return job


@router.get("/generate/{job_id}/result", response_model=GenerationJobResponse)
def get_generation_result(
    job_id: str,
    current_user: User = Depends(get_current_user),
    job_service: JobService = Depends(get_job_service),
) -> GenerationJobResponse:
    """Return final metadata and mesh info for a completed generation job."""
    try:
        job = job_service.get_job(job_id, user_id=current_user.id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if not job:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found.")
    return job


@router.post("/generate/batch", response_model=BatchGenerationResponse)
def start_batch_generation(
    request: BatchGenerationRequest,
    current_user: User = Depends(get_csrf_protected_user),
    job_service: JobService = Depends(get_job_service),
) -> BatchGenerationResponse:
    """Start a background batch of TripoSR reconstructions."""
    try:
        return job_service.submit_batch_job(request, user_id=current_user.id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/generate/batch/{batch_id}/status", response_model=BatchGenerationResponse)
def get_batch_status(
    batch_id: str,
    current_user: User = Depends(get_current_user),
    job_service: JobService = Depends(get_job_service),
) -> BatchGenerationResponse:
    """Return status for a batch generation run."""
    try:
        batch = job_service.get_batch(batch_id, user_id=current_user.id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if not batch:
        raise HTTPException(status_code=404, detail=f"Batch '{batch_id}' not found.")
    return batch
