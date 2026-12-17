"""Mesh repair service preserving approved V16.52 parity repair and blocking V16.64."""

from __future__ import annotations

from typing import Tuple

import trimesh

from app.core.exceptions import CandidatePolicyError
from app.geometry.topology import repair_winding_controlled


class MeshRepairService:
    """Applies approved topological/winding repairs without mutating source meshes."""

    def apply_controlled_winding_repair(
        self,
        mesh: trimesh.Trimesh,
        ensure_positive_volume: bool = True,
    ) -> Tuple[trimesh.Trimesh, dict]:
        """Apply V16.52 BFS 2-coloring winding repair (zero vertex movement)."""
        return repair_winding_controlled(mesh, ensure_positive_volume=ensure_positive_volume)

    def run_v16_64_laplacian_repair(self, *args, **kwargs):
        """Explicitly blocked: V16.64 caused 524 face inversions (>90 deg) and is REJECTED."""
        raise CandidatePolicyError(
            "V16.64 Ring-2 constrained Laplacian smoothing is a REJECTED algorithm "
            "(mean normal deviation 30.77 deg, 524 faces > 90 deg, 369 faces > 150 deg). "
            "It cannot be used in production."
        )
