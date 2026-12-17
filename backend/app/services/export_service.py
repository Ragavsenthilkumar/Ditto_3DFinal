"""GLB and PLY export service with mandatory reload verification (V16.52.1, Cell 588)."""

from __future__ import annotations

from pathlib import Path
from typing import Optional

import trimesh

from app.core.exceptions import MeshValidationError
from app.core.schemas import ExportValidationReport


class ExportService:
    """Exports meshes to GLB/PLY and immediately reloads them to verify integrity."""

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

        if export_glb:
            glb_path = out_dir / f"{stem}.glb"
            mesh.export(glb_path)
            if not glb_path.exists() or glb_path.stat().st_size == 0:
                raise MeshValidationError(f"GLB export produced empty file: {glb_path}")
            glb_exported = True
            paths["glb"] = glb_path

            # Mandatory reload verification (V16.52.1)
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
            glb_reload_valid = (
                reloaded_v == len(mesh.vertices)
                and reloaded_f == len(mesh.faces)
                and reloaded_v > 0
                and reloaded_f > 0
            )

        if export_ply:
            ply_path = out_dir / f"{stem}.ply"
            mesh.export(ply_path)
            if not ply_path.exists() or ply_path.stat().st_size == 0:
                raise MeshValidationError(f"PLY export produced empty file: {ply_path}")
            ply_exported = True
            paths["ply"] = ply_path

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
