"""Conservative mesh cleaning service (migrated from Cells 218-224, 483-484, 519)."""

from __future__ import annotations

from typing import Tuple

import numpy as np
import trimesh

from app.geometry.components import extract_largest_component


class MeshCleaningService:
    """Performs non-destructive conservative mesh cleaning on a copy of the input mesh."""

    def clean_mesh(
        self,
        mesh: trimesh.Trimesh,
        keep_largest_component: bool = True,
        merge_vertices: bool = True,
    ) -> Tuple[trimesh.Trimesh, dict]:
        cleaned = mesh.copy()
        initial_v = int(len(cleaned.vertices))
        initial_f = int(len(cleaned.faces))

        cleaned.remove_infinite_values()
        if len(cleaned.faces) > 0:
            cleaned.update_faces(cleaned.nondegenerate_faces())
            cleaned.update_faces(cleaned.unique_faces())
        cleaned.remove_unreferenced_vertices()

        if merge_vertices and len(cleaned.vertices) > 0:
            cleaned.merge_vertices()
            if len(cleaned.faces) > 0:
                cleaned.update_faces(cleaned.nondegenerate_faces())
                cleaned.update_faces(cleaned.unique_faces())
            cleaned.remove_unreferenced_vertices()

        comp_info = {"total_components": 1, "kept_faces": len(cleaned.faces), "removed_faces": 0}
        if keep_largest_component and len(cleaned.faces) > 0:
            cleaned, comp_info = extract_largest_component(cleaned)

        if len(cleaned.faces) > 0:
            cleaned.fix_normals()

        stats = {
            "initial_vertices": initial_v,
            "initial_faces": initial_f,
            "cleaned_vertices": int(len(cleaned.vertices)),
            "cleaned_faces": int(len(cleaned.faces)),
            "component_info": comp_info,
        }
        return cleaned, stats
