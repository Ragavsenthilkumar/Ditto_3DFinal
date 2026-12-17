"""Project management and image upload routes."""

from __future__ import annotations

import shutil
import uuid
from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, UploadFile

from app.core.schemas import ProjectCreateRequest, ProjectRecord
from app.dependencies import AppContainer, get_container

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.post("", response_model=ProjectRecord, status_code=201)
def create_project(
    req: ProjectCreateRequest,
    container: AppContainer = Depends(get_container),
) -> ProjectRecord:
    return container.projects.create_project(req)


@router.get("", response_model=List[ProjectRecord])
def list_projects(container: AppContainer = Depends(get_container)) -> List[ProjectRecord]:
    return container.projects.list_projects()


@router.get("/{project_id}", response_model=ProjectRecord)
def get_project(
    project_id: str,
    container: AppContainer = Depends(get_container),
) -> ProjectRecord:
    return container.projects.get_project(project_id)


@router.post("/{project_id}/upload-image", response_model=dict)
def upload_project_image(
    project_id: str,
    file: UploadFile = File(...),
    container: AppContainer = Depends(get_container),
) -> dict:
    container.projects.get_project(project_id)
    ext = Path(file.filename or "input.png").suffix or ".png"
    dest = container.settings.input_dir / f"{project_id}_{uuid.uuid4().hex[:8]}{ext}"
    with dest.open("wb") as out:
        shutil.copyfileobj(file.file, out)

    art = container.artifacts.register_artifact(
        name=file.filename or dest.name,
        kind="input_image",
        path=dest,
        immutable=True,
        metadata={"project_id": project_id, "content_type": file.content_type},
    )
    proj = container.projects.attach_input_image(project_id, art.artifact_id)
    return {"project": proj.model_dump(), "artifact": art.model_dump()}
