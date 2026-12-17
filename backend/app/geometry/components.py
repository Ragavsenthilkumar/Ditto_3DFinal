"""Connected-component analysis and largest-component extraction.

Migrated from notebook cells:
- Cell 142: face_adjacency + connected_components
- Cell 218-224: Spider-Man component split
- Cell 481-484 (V2): Apple clean component split
- Cell 527 (V16.1): Apple body component identification
"""

from __future__ import annotations

from typing import List, Tuple

import numpy as np
import trimesh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def analyze_components(mesh: trimesh.Trimesh) -> List[dict]:
    """Return component summaries sorted by face count descending."""
    if len(mesh.faces) == 0:
        return []
    parts = mesh.split(only_watertight=False)
    summaries = []
    for idx, part in enumerate(parts):
        summaries.append({
            "component_index": idx,
            "vertices": int(len(part.vertices)),
            "faces": int(len(part.faces)),
            "watertight": bool(part.is_watertight),
            "surface_area": float(part.area),
            "dimensions": [float(x) for x in part.extents],
        })
    summaries.sort(key=lambda x: x["faces"], reverse=True)
    return summaries


def extract_largest_component(mesh: trimesh.Trimesh) -> Tuple[trimesh.Trimesh, dict]:
    """Extract the largest connected face component without modifying input mesh."""
    parts = mesh.split(only_watertight=False)
    if not parts:
        return mesh.copy(), {"total_components": 0, "kept_faces": 0, "removed_faces": 0}

    parts_sorted = sorted(parts, key=lambda p: len(p.faces), reverse=True)
    largest = parts_sorted[0].copy()
    largest.remove_unreferenced_vertices()
    total_faces = sum(len(p.faces) for p in parts_sorted)
    kept_faces = len(largest.faces)
    return largest, {
        "total_components": len(parts_sorted),
        "kept_faces": int(kept_faces),
        "removed_faces": int(total_faces - kept_faces),
        "kept_fraction": float(kept_faces / total_faces) if total_faces > 0 else 1.0,
    }


def face_adjacency_components(mesh: trimesh.Trimesh) -> Tuple[int, np.ndarray]:
    """Compute face-connected components using SciPy sparse graph."""
    n_faces = len(mesh.faces)
    if n_faces == 0:
        return 0, np.empty(0, dtype=np.int64)
    adj = np.asarray(mesh.face_adjacency, dtype=np.int64)
    if len(adj) == 0:
        return n_faces, np.arange(n_faces, dtype=np.int64)
    rows = np.concatenate([adj[:, 0], adj[:, 1]])
    cols = np.concatenate([adj[:, 1], adj[:, 0]])
    graph = coo_matrix((np.ones(len(rows)), (rows, cols)), shape=(n_faces, n_faces)).tocsr()
    n_comp, labels = connected_components(graph, directed=False)
    return int(n_comp), labels
