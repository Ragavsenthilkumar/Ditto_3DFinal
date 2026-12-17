"""Two-object and multi-object 3D scene composition service (Phase Seven)."""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Dict, List

import numpy as np
import trimesh

from app.core.exceptions import MeshValidationError
from app.core.schemas import SceneComposeRequest, SceneComposeResponse
from app.services.export_service import ExportService


class SceneService:
    """Composes multiple reconstructed 3D objects into a single validated GLB scene without destructive merging."""

    def __init__(self, scene_dir: Path, export_service: ExportService) -> None:
        self.scene_dir = Path(scene_dir)
        self.scene_dir.mkdir(parents=True, exist_ok=True)
        self.export_service = export_service

    def compose_scene(
        self,
        req: SceneComposeRequest,
        mesh_lookup: Dict[str, Path],
    ) -> tuple[SceneComposeResponse, Path]:
        scene = trimesh.Scene()
        identities: List[dict] = []
        placed_boxes: List[np.ndarray] = []
        warnings: List[str] = []

        for idx, obj in enumerate(req.objects):
            mesh_path = mesh_lookup[obj.mesh_id]
            loaded = trimesh.load(mesh_path, force="mesh", process=False)
            if isinstance(loaded, trimesh.Scene):
                geoms = [g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
                if not geoms:
                    raise MeshValidationError(f"Mesh '{obj.mesh_id}' contains no Trimesh geometry.")
                mesh = geoms[0].copy()
            else:
                mesh = loaded.copy()

            # Center mesh at origin before scaling/rotation
            centroid = mesh.bounding_box.centroid
            mesh.apply_translation(-centroid)

            if obj.normalize_scale:
                max_ext = float(np.max(mesh.extents))
                if max_ext > 1e-12:
                    mesh.apply_scale(obj.target_extent / max_ext)

            rx, ry, rz = np.radians(obj.rotation_deg)
            rot_mat = trimesh.transformations.euler_matrix(rx, ry, rz, axes="sxyz")
            trans_mat = trimesh.transformations.translation_matrix(obj.position)
            transform = trans_mat @ rot_mat

            node_name = obj.label or f"object_{idx}_{obj.mesh_id}"
            scene.add_geometry(mesh, node_name=node_name, geom_name=node_name, transform=transform)

            transformed = mesh.copy()
            transformed.apply_transform(transform)
            placed_boxes.append(transformed.bounds)

            identities.append({
                "node_name": node_name,
                "mesh_id": obj.mesh_id,
                "vertices": int(len(mesh.vertices)),
                "faces": int(len(mesh.faces)),
                "position": obj.position,
                "rotation_deg": obj.rotation_deg,
                "bounds_min": [float(x) for x in transformed.bounds[0]],
                "bounds_max": [float(x) for x in transformed.bounds[1]],
            })

        # Object separation check
        for i in range(len(placed_boxes)):
            for j in range(i + 1, len(placed_boxes)):
                b1, b2 = placed_boxes[i], placed_boxes[j]
                gap_axes = np.maximum(0.0, np.maximum(b1[0] - b2[1], b2[0] - b1[1]))
                dist = float(np.linalg.norm(gap_axes))
                if dist < req.min_separation:
                    warnings.append(
                        f"Objects {i} and {j} separation ({dist:.4f}) is below minimum ({req.min_separation:.4f})."
                    )

        scene_id = f"scene_{uuid.uuid4().hex[:10]}"
        out_path = self.scene_dir / f"{scene_id}.glb"
        scene.export(out_path)

        # Scene reload validation
        reloaded = trimesh.load(out_path, force="scene", process=False)
        reload_valid = isinstance(reloaded, trimesh.Scene) and len(reloaded.geometry) == len(req.objects)

        bounds = scene.bounds if scene.bounds is not None else np.zeros((2, 3))
        dims = bounds[1] - bounds[0]

        resp = SceneComposeResponse(
            scene_id=scene_id,
            scene_name=req.scene_name,
            object_count=len(req.objects),
            object_identities=identities,
            bounds_min=[float(x) for x in bounds[0]],
            bounds_max=[float(x) for x in bounds[1]],
            scene_dimensions=[float(x) for x in dims],
            glb_artifact_id="",
            reload_valid=reload_valid,
            warnings=warnings,
        )
        return resp, out_path
