"""Background reconstruction job routes."""

from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, Depends

from app.core.exceptions import ResourceNotFoundError
from app.core.schemas import ReconstructionJob, ReconstructionRequest
from app.dependencies import AppContainer, get_container

router = APIRouter(prefix="/api/reconstruction", tags=["reconstruction"])


@router.post("", response_model=ReconstructionJob, status_code=202)
def start_reconstruction(
    req: ReconstructionRequest,
    background_tasks: BackgroundTasks,
    container: AppContainer = Depends(get_container),
) -> ReconstructionJob:
    job = container.orchestrator.create_job(req)
    background_tasks.add_task(container.orchestrator.execute_job, job.job_id, req)
    return job


@router.get("/{job_id}", response_model=ReconstructionJob)
def get_reconstruction_job(
    job_id: str,
    container: AppContainer = Depends(get_container),
) -> ReconstructionJob:
    job = container.orchestrator.get_job(job_id)
    if job is None:
        raise ResourceNotFoundError(f"Reconstruction job '{job_id}' not found.")
    return job


@router.get("/{job_id}/status", response_model=dict)
def get_reconstruction_status(
    job_id: str,
    container: AppContainer = Depends(get_container),
) -> dict:
    job = container.orchestrator.get_job(job_id)
    if job is None:
        raise ResourceNotFoundError(f"Reconstruction job '{job_id}' not found.")
    return {
        "job_id": job.job_id,
        "project_id": job.project_id,
        "status": job.status,
        "current_stage": job.current_stage,
        "progress_percent": job.progress_percent,
        "result_candidate_id": job.result_candidate_id,
        "error": job.error,
        "stages": [s.model_dump() for s in job.stages],
    }
