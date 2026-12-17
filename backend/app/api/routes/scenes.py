"""Two-object and multi-object scene composition routes."""

from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Depends

from app.core.exceptions import ResourceNotFoundError
from app.core.schemas import SceneComposeRequest, SceneComposeResponse
from app.dependencies import AppContainer, get_container

router = APIRouter(prefix="/api/scenes", tags=["scenes"])


@router.post("/compose", response_model=SceneComposeResponse, status_code=201)
def compose_scene(
    req: SceneComposeRequest,
    container: AppContainer = Depends(get_container),
) -> SceneComposeResponse:
    mesh_lookup: dict[str, Path] = {}
    for obj in req.objects:
        cand = container.artifacts.get_candidate(obj.mesh_id)
        glb_str = cand.artifact_paths.get("glb")
        if not glb_str or not Path(glb_str).exists():
            raise ResourceNotFoundError(f"Local GLB not found for mesh candidate '{obj.mesh_id}'.")
        mesh_lookup[obj.mesh_id] = Path(glb_str)

    resp, out_path = container.scenes.compose_scene(req, mesh_lookup)
    art = container.artifacts.register_artifact(
        name=f"{resp.scene_id}.glb",
        kind="scene_glb",
        path=out_path,
        immutable=True,
        metadata={"scene_name": req.scene_name, "object_count": resp.object_count},
    )
    resp.glb_artifact_id = art.artifact_id
    return resp
