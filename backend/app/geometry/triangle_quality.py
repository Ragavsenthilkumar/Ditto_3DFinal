"""Triangle quality, aspect ratio, and minimum-angle calculations.

Migrated from notebook cells:
- Cell 570 (V16.39): edge length ratio & quality
- Cell 589 (V16.53): 4*sqrt(3)*area / (a^2 + b^2 + c^2)
- Cell 600 (V16.60) & Cell 604 (V16.64): patch quality metrics
"""

from __future__ import annotations

from typing import Dict

import numpy as np


def compute_triangle_quality(vertices: np.ndarray, faces: np.ndarray) -> np.ndarray:
    """Compute dimensionless triangle quality in [0, 1] (1.0 = equilateral)."""
    v = np.asarray(vertices, dtype=np.float64)
    f = np.asarray(faces, dtype=np.int64)
    if len(f) == 0:
        return np.empty(0, dtype=np.float64)

    tri = v[f]
    a = np.linalg.norm(tri[:, 1] - tri[:, 0], axis=1)
    b = np.linalg.norm(tri[:, 2] - tri[:, 1], axis=1)
    c = np.linalg.norm(tri[:, 0] - tri[:, 2], axis=1)

    area2 = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)
    denom = a * a + b * b + c * c
    q = np.zeros(len(f), dtype=np.float64)
    valid = denom > 1e-15
    q[valid] = (2.0 * np.sqrt(3.0) * area2[valid]) / denom[valid]
    return q


def compute_min_interior_angles(vertices: np.ndarray, faces: np.ndarray) -> np.ndarray:
    """Compute minimum interior angle (degrees) per triangle (V16.48)."""
    v = np.asarray(vertices, dtype=np.float64)
    f = np.asarray(faces, dtype=np.int64)
    if len(f) == 0:
        return np.empty(0, dtype=np.float64)

    tri = v[f]
    e01 = tri[:, 1] - tri[:, 0]
    e12 = tri[:, 2] - tri[:, 1]
    e20 = tri[:, 0] - tri[:, 2]

    def _angle(u: np.ndarray, w: np.ndarray) -> np.ndarray:
        nu = np.linalg.norm(u, axis=1)
        nw = np.linalg.norm(w, axis=1)
        denom = np.maximum(nu * nw, 1e-15)
        cos_a = np.clip(np.sum(u * w, axis=1) / denom, -1.0, 1.0)
        return np.degrees(np.arccos(cos_a))

    ang0 = _angle(e01, -e20)
    ang1 = _angle(-e01, e12)
    ang2 = _angle(-e12, e20)
    return np.minimum(np.minimum(ang0, ang1), ang2)


def summarize_triangle_quality(vertices: np.ndarray, faces: np.ndarray) -> Dict[str, float | int]:
    """Return summary statistics of triangle quality across a mesh."""
    q = compute_triangle_quality(vertices, faces)
    if len(q) == 0:
        return {
            "min": 0.0,
            "p05": 0.0,
            "median": 0.0,
            "mean": 0.0,
            "below_005": 0,
            "below_010": 0,
        }
    return {
        "min": float(np.min(q)),
        "p05": float(np.percentile(q, 5)),
        "median": float(np.median(q)),
        "mean": float(np.mean(q)),
        "below_005": int(np.sum(q < 0.05)),
        "below_010": int(np.sum(q < 0.10)),
    }
