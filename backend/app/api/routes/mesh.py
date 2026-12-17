"""Mesh candidate metadata, preview, and promotion routes."""

from __future__ import annotations

from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse

from app.core.exceptions import ResourceNotFoundError
from app.core.schemas import CandidateStatus, MeshCandidate, MeshValidationReport
from app.dependencies import AppContainer, get_container

router = APIRouter(prefix="/api/mesh", tags=["mesh"])


@router.get("/candidates", response_model=List[MeshCandidate])
def list_candidates(
    project_id: Optional[str] = Query(default=None),
    container: AppContainer = Depends(get_container),
) -> List[MeshCandidate]:
    return container.artifacts.list_candidates(project_id=project_id)


@router.get("/{mesh_id}/metadata", response_model=MeshCandidate)
def get_mesh_metadata(
    mesh_id: str,
    container: AppContainer = Depends(get_container),
) -> MeshCandidate:
    return container.artifacts.get_candidate(mesh_id)


@router.get("/{mesh_id}/validation", response_model=MeshValidationReport)
def get_mesh_validation(
    mesh_id: str,
    container: AppContainer = Depends(get_container),
) -> MeshValidationReport:
    cand = container.artifacts.get_candidate(mesh_id)
    if cand.validation_report is None:
        raise ResourceNotFoundError(f"Validation report for mesh '{mesh_id}' is not available.")
    return cand.validation_report


@router.get("/{mesh_id}/preview")
def preview_mesh_glb(
    mesh_id: str,
    container: AppContainer = Depends(get_container),
):
    cand = container.artifacts.get_candidate(mesh_id)
    glb_path_str = cand.artifact_paths.get("glb")
    if not glb_path_str or not Path(glb_path_str).exists():
        raise ResourceNotFoundError(f"GLB preview file for mesh '{mesh_id}' does not exist locally.")
    return FileResponse(
        path=glb_path_str,
        media_type="model/gltf-binary",
        filename=f"{mesh_id}.glb",
        headers={"Cache-Control": "no-store, max-age=0"},
    )


@router.post("/{mesh_id}/promote", response_model=MeshCandidate)
def promote_mesh_candidate(
    mesh_id: str,
    target_status: CandidateStatus,
    container: AppContainer = Depends(get_container),
) -> MeshCandidate:
    return container.artifacts.promote_candidate(mesh_id, target_status)
