"""Background reconstruction job and Kaggle GPU artifact ingestion routes."""

from __future__ import annotations

import shutil
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, UploadFile

from app.core.exceptions import ResourceNotFoundError
from app.core.schemas import (
    MeshCandidate,
    ModelRegistryResponse,
    ReconstructionJob,
    ReconstructionRequest,
)
from app.dependencies import AppContainer, get_container

router = APIRouter(prefix="/api/reconstruction", tags=["reconstruction"])


@router.get("/models", response_model=ModelRegistryResponse)
def list_reconstruction_models(
    container: AppContainer = Depends(get_container),
) -> ModelRegistryResponse:
    """Return the central model registry, compatibility status, and exclusive active engine."""
    return container.model_manager.get_registry()


@router.post("", response_model=ReconstructionJob, status_code=202)
def start_reconstruction(
    req: ReconstructionRequest,
    background_tasks: BackgroundTasks,
    container: AppContainer = Depends(get_container),
) -> ReconstructionJob:
    selected_backend = container.model_manager.validate_before_inference(
        req.backend,
        backends=req.backends,
    )
    normalized_req = req.model_copy(update={"backend": selected_backend, "backends": None})
    job = container.orchestrator.create_job(normalized_req)
    background_tasks.add_task(container.orchestrator.execute_job, job.job_id, normalized_req)
    return job


@router.post("/ingest-external", response_model=MeshCandidate, status_code=201)
def ingest_external_gpu_reconstruction(
    project_id: str = Form(...),
    source_image_sha256: str = Form(...),
    model_version: str = Form(...),
    checkpoint_version: str = Form(...),
    inference_device: str = Form(default="cuda:0"),
    inference_duration_ms: float = Form(default=0.0),
    job_id: Optional[str] = Form(default=None),
    glb_file: UploadFile = File(...),
    container: AppContainer = Depends(get_container),
) -> MeshCandidate:
    """Ingest a real GPU-reconstructed GLB from Kaggle into the local ISAII project."""
    temp_glb = container.settings.temp_dir / f"ingest_{uuid.uuid4().hex[:10]}.glb"
    with temp_glb.open("wb") as out:
        shutil.copyfileobj(glb_file.file, out)

    return container.orchestrator.ingest_external_glb(
        project_id=project_id,
        glb_source_path=temp_glb,
        source_image_sha256=source_image_sha256,
        model_version=model_version,
        checkpoint_version=checkpoint_version,
        inference_device=inference_device,
        inference_duration_ms=inference_duration_ms,
        external_job_id=job_id,
    )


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
        "selected_backend": job.selected_backend,
        "status": job.status,
        "current_stage": job.current_stage,
        "progress_percent": job.progress_percent,
        "result_candidate_id": job.result_candidate_id,
        "error": job.error,
        "stages": [s.model_dump() for s in job.stages],
    }
