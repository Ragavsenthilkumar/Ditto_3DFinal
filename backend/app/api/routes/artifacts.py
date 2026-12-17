"""Artifact metadata and file download routes."""

from __future__ import annotations

from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse

from app.core.exceptions import ResourceNotFoundError
from app.core.schemas import ArtifactRecord
from app.dependencies import AppContainer, get_container

router = APIRouter(prefix="/api/artifacts", tags=["artifacts"])


@router.get("", response_model=List[ArtifactRecord])
def list_artifacts(
    kind: Optional[str] = Query(default=None),
    container: AppContainer = Depends(get_container),
) -> List[ArtifactRecord]:
    return container.artifacts.list_artifacts(kind=kind)


@router.get("/{artifact_id}", response_model=ArtifactRecord)
def get_artifact(
    artifact_id: str,
    container: AppContainer = Depends(get_container),
) -> ArtifactRecord:
    return container.artifacts.get_artifact(artifact_id)


@router.get("/{artifact_id}/download")
def download_artifact(
    artifact_id: str,
    container: AppContainer = Depends(get_container),
):
    art = container.artifacts.get_artifact(artifact_id)
    p = Path(art.path)
    if not p.exists():
        raise ResourceNotFoundError(f"Artifact file missing on disk: {p}")
    return FileResponse(
        path=str(p),
        filename=p.name,
        headers={"Cache-Control": "no-store, max-age=0"},
    )
