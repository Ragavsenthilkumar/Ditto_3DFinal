"""Standalone mesh upload and geometry validation route."""

from __future__ import annotations

import shutil
import uuid
from pathlib import Path

import trimesh
from fastapi import APIRouter, Depends, File, UploadFile

from app.core.schemas import MeshValidationReport
from app.dependencies import AppContainer, get_container

router = APIRouter(prefix="/api/validation", tags=["validation"])


@router.post("/inspect", response_model=MeshValidationReport)
def inspect_uploaded_mesh(
    file: UploadFile = File(...),
    container: AppContainer = Depends(get_container),
) -> MeshValidationReport:
    ext = Path(file.filename or "mesh.glb").suffix or ".glb"
    temp_path = container.settings.temp_dir / f"inspect_{uuid.uuid4().hex[:8]}{ext}"
    with temp_path.open("wb") as out:
        shutil.copyfileobj(file.file, out)

    loaded = trimesh.load(temp_path, force="mesh", process=False)
    if isinstance(loaded, trimesh.Scene):
        geoms = [g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
        mesh = geoms[0] if geoms else trimesh.Trimesh()
    else:
        mesh = loaded

    return container.validation.validate(
        mesh=mesh,
        candidate_id=f"inspect_{temp_path.stem}",
        source_version="uploaded_mesh",
    )
