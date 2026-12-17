"""Safe face-normal computation, dihedral angles, and normal-deviation audits.

Migrated from notebook cells:
- Cell 605-607 (V16.64.1-V16.64.3): tuple unpacking hotfix for trimesh.triangles.normals
- Cell 608 (V16.64.4): face orientation classification (>90 deg, >150 deg)
- Cell 610 (V16.64.6): direct geometric normal & area audit
"""

from __future__ import annotations

from typing import Dict, Optional, Tuple

import numpy as np
import trimesh


def calculate_face_normals(
    vertices: np.ndarray,
    faces: np.ndarray,
    eps: float = 1e-12,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Compute unit face normals, validity mask, and triangle areas directly from geometry.

    Avoids the Trimesh tuple-unpacking pitfall that caused Cell 604 to fail.
    """
    v = np.asarray(vertices, dtype=np.float64)
    f = np.asarray(faces, dtype=np.int64)
    if len(f) == 0:
        return np.empty((0, 3), dtype=np.float64), np.empty((0,), dtype=bool), np.empty((0,), dtype=np.float64)

    triangles = v[f]
    cross = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
    lengths = np.linalg.norm(cross, axis=1)
    normals = np.zeros_like(cross)
    valid = lengths > eps
    normals[valid] = cross[valid] / lengths[valid, None]
    return normals, valid, lengths * 0.5


def compute_dihedral_angles(mesh: trimesh.Trimesh) -> Dict[str, float | int]:
    """Compute dihedral normal angles (degrees) across all adjacent face pairs."""
    if len(mesh.faces) == 0 or len(mesh.face_adjacency) == 0:
        return {
            "adjacent_pairs": 0,
            "p50_deg": 0.0,
            "p95_deg": 0.0,
            "max_deg": 0.0,
            "above_30_deg": 0,
            "above_90_deg": 0,
            "above_150_deg": 0,
        }

    normals, valid, _ = calculate_face_normals(mesh.vertices, mesh.faces)
    adj = np.asarray(mesh.face_adjacency, dtype=np.int64)
    pair_valid = valid[adj[:, 0]] & valid[adj[:, 1]]
    if not np.any(pair_valid):
        return {
            "adjacent_pairs": 0,
            "p50_deg": 0.0,
            "p95_deg": 0.0,
            "max_deg": 0.0,
            "above_30_deg": 0,
            "above_90_deg": 0,
            "above_150_deg": 0,
        }

    adj_v = adj[pair_valid]
    dots = np.clip(np.sum(normals[adj_v[:, 0]] * normals[adj_v[:, 1]], axis=1), -1.0, 1.0)
    angles = np.degrees(np.arccos(dots))

    return {
        "adjacent_pairs": int(len(angles)),
        "p50_deg": float(np.percentile(angles, 50)),
        "p95_deg": float(np.percentile(angles, 95)),
        "max_deg": float(np.max(angles)),
        "above_30_deg": int(np.sum(angles > 30.0)),
        "above_90_deg": int(np.sum(angles > 90.0)),
        "above_150_deg": int(np.sum(angles > 150.0)),
    }


def compare_face_normals(
    source_vertices: np.ndarray,
    candidate_vertices: np.ndarray,
    faces: np.ndarray,
    face_indices: Optional[np.ndarray] = None,
) -> Dict[str, float | int]:
    """Compare face normals between source and candidate sharing identical face indexing (V16.64.6)."""
    f = np.asarray(faces, dtype=np.int64)
    if face_indices is not None:
        f = f[np.asarray(face_indices, dtype=np.int64)]

    n0, v0, _ = calculate_face_normals(source_vertices, f)
    n1, v1, _ = calculate_face_normals(candidate_vertices, f)
    valid = v0 & v1

    if not np.any(valid):
        return {
            "valid_faces": 0,
            "mean_deg": 0.0,
            "median_deg": 0.0,
            "p95_deg": 0.0,
            "max_deg": 0.0,
            "above_90_deg": 0,
            "above_150_deg": 0,
        }

    dots = np.clip(np.sum(n0[valid] * n1[valid], axis=1), -1.0, 1.0)
    angles = np.degrees(np.arccos(dots))

    return {
        "valid_faces": int(np.sum(valid)),
        "mean_deg": float(np.mean(angles)),
        "median_deg": float(np.median(angles)),
        "p95_deg": float(np.percentile(angles, 95)),
        "max_deg": float(np.max(angles)),
        "above_90_deg": int(np.sum(angles > 90.0)),
        "above_150_deg": int(np.sum(angles > 150.0)),
    }
