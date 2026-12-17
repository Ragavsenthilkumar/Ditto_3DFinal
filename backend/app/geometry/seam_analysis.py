"""Seam continuity and transition-region defect analysis.

Migrated from notebook cells:
- Cell 541 (V16.12) & Cell 592 (V16.54): seam dihedral angle audit
- Cell 596-600 (V16.57-V16.60): transition-region defect clustering
"""

from __future__ import annotations

from typing import Dict

import numpy as np
import trimesh

from .normals import calculate_face_normals
from .triangle_quality import compute_triangle_quality


def analyze_seam_continuity(mesh: trimesh.Trimesh, region_a_mask: np.ndarray) -> Dict[str, float | int]:
    """Measure dihedral angles across edges separating region_a_mask from ~region_a_mask (V16.54)."""
    adj = np.asarray(mesh.face_adjacency, dtype=np.int64)
    if len(adj) == 0:
        return {"seam_edges": 0, "mean_deg": 0.0, "p50_deg": 0.0, "p95_deg": 0.0, "max_deg": 0.0}

    mask = np.asarray(region_a_mask, dtype=bool)
    seam_mask = mask[adj[:, 0]] != mask[adj[:, 1]]
    seam_adj = adj[seam_mask]
    if len(seam_adj) == 0:
        return {"seam_edges": 0, "mean_deg": 0.0, "p50_deg": 0.0, "p95_deg": 0.0, "max_deg": 0.0}

    normals, valid, _ = calculate_face_normals(mesh.vertices, mesh.faces)
    pair_valid = valid[seam_adj[:, 0]] & valid[seam_adj[:, 1]]
    seam_adj = seam_adj[pair_valid]
    if len(seam_adj) == 0:
        return {"seam_edges": 0, "mean_deg": 0.0, "p50_deg": 0.0, "p95_deg": 0.0, "max_deg": 0.0}

    dots = np.clip(np.sum(normals[seam_adj[:, 0]] * normals[seam_adj[:, 1]], axis=1), -1.0, 1.0)
    angles = np.degrees(np.arccos(dots))
    return {
        "seam_edges": int(len(angles)),
        "mean_deg": float(np.mean(angles)),
        "p50_deg": float(np.percentile(angles, 50)),
        "p95_deg": float(np.percentile(angles, 95)),
        "max_deg": float(np.max(angles)),
        "above_30_deg": int(np.sum(angles > 30.0)),
        "above_90_deg": int(np.sum(angles > 90.0)),
    }


def detect_severe_defect_edges(
    mesh: trimesh.Trimesh,
    angle_threshold_deg: float = 30.0,
    quality_threshold: float = 0.05,
) -> dict:
    """Identify edges with severe normal discontinuities or adjacent low-quality faces (V16.57)."""
    adj = np.asarray(mesh.face_adjacency, dtype=np.int64)
    edges = np.asarray(mesh.face_adjacency_edges, dtype=np.int64)
    if len(adj) == 0:
        return {"severe_edge_count": 0, "angle_defect_count": 0, "quality_defect_count": 0}

    normals, valid, _ = calculate_face_normals(mesh.vertices, mesh.faces)
    quality = compute_triangle_quality(mesh.vertices, mesh.faces)

    pair_valid = valid[adj[:, 0]] & valid[adj[:, 1]]
    angles = np.zeros(len(adj), dtype=np.float64)
    dots = np.clip(np.sum(normals[adj[pair_valid, 0]] * normals[adj[pair_valid, 1]], axis=1), -1.0, 1.0)
    angles[pair_valid] = np.degrees(np.arccos(dots))

    angle_defect = angles > angle_threshold_deg
    min_q = np.minimum(quality[adj[:, 0]], quality[adj[:, 1]])
    quality_defect = min_q < quality_threshold
    severe = angle_defect | quality_defect

    return {
        "severe_edge_count": int(np.sum(severe)),
        "angle_defect_count": int(np.sum(angle_defect)),
        "quality_defect_count": int(np.sum(quality_defect)),
        "severe_edges": edges[severe],
    }
