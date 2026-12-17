"""Mesh geometry repair, coordinate normalization, and validation using Trimesh."""

from __future__ import annotations

from pathlib import Path
from typing import Optional

import numpy as np

from app.schemas.responses import MeshInfo
from app.utils.logger import get_logger

logger = get_logger("ditto3d.mesh")

# Rigid right-handed orthogonal transform (det = +1) converting:
# TripoSR coords (X=front, Y=right, Z=up) -> glTF/Three.js (X=right, Y=up, Z=front).
TRIPOSR_TO_GLTF_MATRIX = np.array(
    [
        [0.0, 1.0, 0.0, 0.0],
        [0.0, 0.0, 1.0, 0.0],
        [1.0, 0.0, 0.0, 0.0],
        [0.0, 0.0, 0.0, 1.0],
    ],
    dtype=np.float64,
)


def _extract_single_trimesh(loaded: object):
    import trimesh

    if isinstance(loaded, trimesh.Scene):
        geometries = [
            g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)
        ]
        if not geometries:
            return None
        return (
            geometries[0]
            if len(geometries) == 1
            else trimesh.util.concatenate(geometries)
        )
    if isinstance(loaded, trimesh.Trimesh):
        return loaded
    return None


class MeshService:
    """Repairs orientation/normals and validates generated GLB meshes with Trimesh."""

    @staticmethod
    def postprocess_triposr_glb(glb_path: Path) -> None:
        """Convert TripoSR Z-up coordinates to glTF Y-up, fix normals, and ground base cleanly."""
        import trimesh

        if not glb_path.is_file():
            raise FileNotFoundError(f"GLB file not found: {glb_path}")

        loaded = trimesh.load(str(glb_path), force="scene", process=False)
        already_normalized = isinstance(loaded, trimesh.Scene) and (
            loaded.metadata.get("ditto3d_axis") == "y-up"
        )
        mesh = _extract_single_trimesh(loaded)
        if mesh is None or len(mesh.vertices) == 0 or len(mesh.faces) == 0:
            raise ValueError("Generated GLB does not contain a valid triangular mesh.")

        if mesh.metadata.get("ditto3d_axis") == "y-up":
            already_normalized = True

        # 1. Rigid orientation conversion from TripoSR (Z-up, +X front) to glTF (Y-up, +Z front)
        if not already_normalized:
            mesh.apply_transform(TRIPOSR_TO_GLTF_MATRIX)

        # 2. Remove non-finite vertices & zero-area/degenerate triangles without stripping vertex colors
        finite_verts = np.isfinite(mesh.vertices).all(axis=1)
        valid_faces = finite_verts[mesh.faces].all(axis=1)
        try:
            valid_faces = valid_faces & mesh.nondegenerate_faces()
        except Exception:
            pass

        if not bool(valid_faces.all()):
            if not bool(valid_faces.any()):
                raise ValueError("Generated GLB contains only degenerate faces.")
            mesh.update_faces(valid_faces)
            mesh.remove_unreferenced_vertices()

        # 3. Ensure outward-facing normals & consistent winding so front and back stay visible
        try:
            trimesh.repair.fix_inversion(mesh, multibody=True)
            trimesh.repair.fix_winding(mesh)
            if mesh.is_watertight and float(mesh.volume) < 0.0:
                mesh.invert()
        except Exception as exc:
            logger.warning("Non-fatal normal repair warning for %s: %s", glb_path.name, exc)

        # Fill small isolated pinholes when possible without altering vertex attributes excessively
        try:
            if not mesh.is_watertight:
                trimesh.repair.fill_holes(mesh)
        except Exception:
            pass

        # Force fresh normal computation on next access
        mesh._cache.clear()
        _ = mesh.vertex_normals

        # 4. Center horizontally (X=0, Z=0) and place object base neatly on ground plane (Y_min=0)
        bounds = mesh.bounds
        if bounds is not None and np.isfinite(bounds).all():
            center_x = float((bounds[0, 0] + bounds[1, 0]) * 0.5)
            min_y = float(bounds[0, 1])
            center_z = float((bounds[0, 2] + bounds[1, 2]) * 0.5)
            mesh.apply_translation([-center_x, -min_y, -center_z])

        mesh.metadata["ditto3d_axis"] = "y-up"
        scene = trimesh.Scene([mesh])
        scene.metadata["ditto3d_axis"] = "y-up"

        tmp_path = glb_path.with_suffix(".tmp.glb")
        scene.export(str(tmp_path), file_type="glb")
        tmp_path.replace(glb_path)

    @staticmethod
    def validate_glb(glb_path: Path) -> MeshInfo:
        """Load a GLB file and verify it contains valid triangular geometry."""
        import trimesh

        if not glb_path.is_file():
            raise FileNotFoundError(f"GLB file not found: {glb_path}")

        loaded = trimesh.load(str(glb_path), force="scene", process=False)
        mesh = _extract_single_trimesh(loaded)

        if mesh is None or not isinstance(mesh, trimesh.Trimesh):
            raise ValueError("Generated GLB does not contain a valid triangular mesh.")

        if len(mesh.vertices) == 0 or len(mesh.faces) == 0:
            raise ValueError("Generated GLB contains empty geometry (0 vertices or faces).")

        # Note: Do not reject non-watertight meshes (verified TripoSR models may be non-watertight).
        try:
            components = len(mesh.split(only_watertight=False))
        except Exception:
            components = None

        return MeshInfo(
            vertices=int(len(mesh.vertices)),
            faces=int(len(mesh.faces)),
            watertight=bool(mesh.is_watertight),
            winding_consistent=bool(mesh.is_winding_consistent),
            euler_number=int(mesh.euler_number) if mesh.euler_number is not None else None,
            connected_components=components,
            bounds=mesh.bounds.tolist() if mesh.bounds is not None else None,
            extents=mesh.extents.tolist() if mesh.extents is not None else None,
            surface_area=round(float(mesh.area), 6),
            volume=round(float(mesh.volume), 6),
        )
