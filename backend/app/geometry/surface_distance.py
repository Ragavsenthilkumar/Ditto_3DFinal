"""Surface-distance, symmetric Chamfer, Hausdorff, and bounding-box fidelity metrics.

Migrated from notebook cells:
- Cell 549 (V16.18): cKDTree vertex distance
- Cell 550 (V16.19): closest_point point-to-surface distance
"""

from __future__ import annotations

from typing import Dict

import numpy as np
import trimesh
from scipy.spatial import cKDTree


def compute_surface_distance_metrics(
    candidate: trimesh.Trimesh,
    reference: trimesh.Trimesh,
    sample_count: int = 5000,
    seed: int = 42,
) -> Dict[str, float]:
    """Compute symmetric Chamfer, Hausdorff, and point-to-surface distance metrics.

    Uses deterministic surface sampling (`trimesh.sample.sample_surface`) plus cKDTree
    and `trimesh.proximity.closest_point` (bounded sample count for predictable runtime).
    """
    n_samples = min(sample_count, max(500, len(candidate.faces) * 2))
    rng = np.random.default_rng(seed)

    pts_cand, _ = trimesh.sample.sample_surface(candidate, n_samples, seed=rng)
    pts_ref, _ = trimesh.sample.sample_surface(reference, n_samples, seed=rng)

    # Symmetric Chamfer & Hausdorff via cKDTree on sampled surface points
    tree_ref = cKDTree(pts_ref)
    tree_cand = cKDTree(pts_cand)
    d_c2r, _ = tree_ref.query(pts_cand)
    d_r2c, _ = tree_cand.query(pts_ref)

    chamfer = float(0.5 * (np.mean(d_c2r ** 2) + np.mean(d_r2c ** 2)))
    hausdorff = float(max(np.max(d_c2r), np.max(d_r2c)))

    # True point-to-surface distance on a deterministic subset
    subset = pts_cand[: min(1000, len(pts_cand))]
    try:
        _, p2s_dist, _ = trimesh.proximity.closest_point(reference, subset)
    except ModuleNotFoundError:
        _, p2s_dist, _ = trimesh.proximity.closest_point_naive(reference, subset)

    return {
        "symmetric_chamfer_distance": chamfer,
        "hausdorff_distance": hausdorff,
        "point_to_surface_mean": float(np.mean(p2s_dist)),
        "point_to_surface_median": float(np.median(p2s_dist)),
        "point_to_surface_p95": float(np.percentile(p2s_dist, 95)),
    }


def compute_bounding_box_deviation(
    candidate: trimesh.Trimesh,
    reference: trimesh.Trimesh,
) -> Dict[str, object]:
    """Compare axis-aligned bounding box extents and bounds between candidate and reference."""
    c_ext = np.asarray(candidate.extents, dtype=np.float64)
    r_ext = np.asarray(reference.extents, dtype=np.float64)
    dim_dev = np.abs(c_ext - r_ext)
    bbox_dev = float(np.linalg.norm(candidate.bounds - reference.bounds))
    return {
        "bounding_box_deviation": bbox_dev,
        "dimensional_deviation": [float(x) for x in dim_dev],
    }
