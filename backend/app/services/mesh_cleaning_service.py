"""Conservative mesh cleaning & volume-preserving Taubin surface smoothing."""

from __future__ import annotations

from typing import Tuple

import numpy as np
import trimesh
from scipy.sparse import coo_matrix

from app.geometry.components import extract_largest_component


def apply_taubin_smoothing(
    mesh: trimesh.Trimesh,
    iterations: int = 6,
    lamb: float = 0.35,
    mu: float = -0.36,
) -> trimesh.Trimesh:
    """Apply volume-preserving Taubin smoothing while preserving vertex colors and topology."""
    if iterations <= 0 or len(mesh.vertices) == 0 or len(mesh.faces) == 0:
        return mesh.copy()

    smoothed = mesh.copy()
    v = np.asarray(smoothed.vertices, dtype=np.float64).copy()
    f = np.asarray(smoothed.faces, dtype=np.int64)

    edges = np.unique(
        np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1),
        axis=0,
    )
    if len(edges) == 0:
        return smoothed

    rows = np.concatenate([edges[:, 0], edges[:, 1]])
    cols = np.concatenate([edges[:, 1], edges[:, 0]])
    adj = coo_matrix((np.ones(len(rows)), (rows, cols)), shape=(len(v), len(v))).tocsr()
    deg = np.asarray(adj.sum(axis=1)).ravel()
    deg[deg == 0] = 1.0

    for _ in range(iterations):
        for factor in (lamb, mu):
            avg = (adj @ v) / deg[:, None]
            v = v + factor * (avg - v)

    # Preserve existing visual (TextureVisuals or vertex_colors)
    if isinstance(smoothed.visual, trimesh.visual.TextureVisuals):
        out = trimesh.Trimesh(vertices=v, faces=f, process=False)
        out.visual = smoothed.visual.copy()
    else:
        vc = None
        if hasattr(smoothed.visual, "vertex_colors") and smoothed.visual.vertex_colors is not None:
            vc = np.asarray(smoothed.visual.vertex_colors).copy()
        out = trimesh.Trimesh(vertices=v, faces=f, vertex_colors=vc, process=False)
    out.fix_normals()
    return out


class MeshCleaningService:
    """Performs non-destructive conservative mesh cleaning and gentle Taubin smoothing."""

    def clean_mesh(
        self,
        mesh: trimesh.Trimesh,
        keep_largest_component: bool = True,
        merge_vertices: bool = True,
        smooth_surface: bool = True,
        taubin_iterations: int = 6,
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

        if smooth_surface and len(cleaned.faces) > 0:
            cleaned = apply_taubin_smoothing(cleaned, iterations=taubin_iterations)
        elif len(cleaned.faces) > 0:
            cleaned.fix_normals()

        stats = {
            "initial_vertices": initial_v,
            "initial_faces": initial_f,
            "cleaned_vertices": int(len(cleaned.vertices)),
            "cleaned_faces": int(len(cleaned.faces)),
            "taubin_smoothed": bool(smooth_surface and len(cleaned.faces) > 0),
            "component_info": comp_info,
        }
        return cleaned, stats
