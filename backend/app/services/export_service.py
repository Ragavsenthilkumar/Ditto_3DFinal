"""GLB and PLY export service with glTF 2.0 linear COLOR_0 conversion and reload verification."""

from __future__ import annotations

from pathlib import Path
from typing import Optional

import numpy as np
import trimesh

from app.core.exceptions import MeshValidationError
from app.core.schemas import ExportValidationReport
from app.services.color_management import (
    linear_uint8_to_srgb_uint8,
    srgb_uint8_to_linear_uint8,
)


class ExportService:
    """Exports meshes to GLB/PLY with accurate glTF 2.0 colour space and reload verification."""

    def export_mesh(
        self,
        mesh: trimesh.Trimesh,
        output_dir: Path,
        stem: str,
        export_glb: bool = True,
        export_ply: bool = True,
    ) -> tuple[dict[str, Path], ExportValidationReport]:
        out_dir = Path(output_dir)
        out_dir.mkdir(parents=True, exist_ok=True)

        paths: dict[str, Path] = {}
        glb_exported = False
        ply_exported = False
        glb_reload_valid = False
        reloaded_v: Optional[int] = None
        reloaded_f: Optional[int] = None
        reloaded_wt: Optional[bool] = None
        reloaded_wc: Optional[bool] = None

        has_tex = (
            isinstance(mesh.visual, trimesh.visual.TextureVisuals)
            and getattr(mesh.visual, "uv", None) is not None
            and getattr(getattr(mesh.visual, "material", None), "baseColorTexture", None) is not None
        )
        has_vc = (not has_tex) and hasattr(mesh.visual, "vertex_colors") and mesh.visual.vertex_colors is not None
        orig_srgb_vc: Optional[np.ndarray] = None
        if has_vc and len(mesh.visual.vertex_colors) > 0:
            vc_arr = np.asarray(mesh.visual.vertex_colors)
            if vc_arr.dtype != np.uint8:
                vc_arr = np.clip(np.round(vc_arr * 255.0), 0, 255).astype(np.uint8)
            orig_srgb_vc = vc_arr

        if export_ply:
            ply_path = out_dir / f"{stem}.ply"
            mesh.export(ply_path)
            if not ply_path.exists() or ply_path.stat().st_size == 0:
                raise MeshValidationError(f"PLY export produced empty file: {ply_path}")
            ply_exported = True
            paths["ply"] = ply_path

        if export_glb:
            glb_path = out_dir / f"{stem}.glb"
            export_mesh_obj = mesh.copy()

            # glTF 2.0 spec requires COLOR_0 in linear space; convert sRGB -> linear
            # and attach a neutral white dielectric PBR material so viewers do not tint/double-gamma.
            if orig_srgb_vc is not None:
                lin_vc = srgb_uint8_to_linear_uint8(orig_srgb_vc)
                export_mesh_obj.visual = trimesh.visual.ColorVisuals(
                    mesh=export_mesh_obj,
                    vertex_colors=lin_vc,
                )

            export_mesh_obj.export(glb_path)
            if not glb_path.exists() or glb_path.stat().st_size == 0:
                raise MeshValidationError(f"GLB export produced empty file: {glb_path}")
            glb_exported = True
            paths["glb"] = glb_path

            # Mandatory reload verification (V16.52.1 + colour round-trip check)
            reloaded = trimesh.load(glb_path, force="mesh", process=False)
            if isinstance(reloaded, trimesh.Scene):
                geoms = [g for g in reloaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
                if not geoms:
                    raise MeshValidationError(f"Reloaded GLB scene contains no Trimesh: {glb_path}")
                reloaded = geoms[0]

            reloaded_v = int(len(reloaded.vertices))
            reloaded_f = int(len(reloaded.faces))
            reloaded_wt = bool(reloaded.is_watertight)
            reloaded_wc = bool(reloaded.is_winding_consistent)

            color_preserved = True
            if has_tex:
                rel_uv = getattr(reloaded.visual, "uv", None)
                rel_mat = getattr(reloaded.visual, "material", None)
                rel_tex = getattr(rel_mat, "baseColorTexture", None) if rel_mat is not None else None
                color_preserved = (
                    isinstance(reloaded.visual, trimesh.visual.TextureVisuals)
                    and rel_uv is not None
                    and len(rel_uv) == reloaded_v
                    and rel_tex is not None
                )
            elif orig_srgb_vc is not None:
                rel_vc = getattr(reloaded.visual, "vertex_colors", None)
                if rel_vc is None or len(rel_vc) != len(orig_srgb_vc):
                    color_preserved = False
                else:
                    rel_srgb = linear_uint8_to_srgb_uint8(np.asarray(rel_vc, dtype=np.uint8))
                    mean_diff = float(np.mean(np.abs(rel_srgb[:, :3].astype(np.float64) - orig_srgb_vc[:, :3].astype(np.float64))))
                    color_preserved = mean_diff <= 3.0

            glb_reload_valid = (
                reloaded_v == len(mesh.vertices)
                and reloaded_f == len(mesh.faces)
                and reloaded_v > 0
                and reloaded_f > 0
                and color_preserved
            )

        report = ExportValidationReport(
            glb_exported=glb_exported,
            ply_exported=ply_exported,
            glb_reload_valid=glb_reload_valid,
            reloaded_vertex_count=reloaded_v,
            reloaded_face_count=reloaded_f,
            reloaded_watertight=reloaded_wt,
            reloaded_winding_consistent=reloaded_wc,
        )
        return paths, report
