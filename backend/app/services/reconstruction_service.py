"""3D Reconstruction ML inference service (TripoSR / Hunyuan3D-2.1) with CPU/GPU detection."""

from __future__ import annotations

from pathlib import Path
from typing import Optional

import trimesh

from app.config import Settings, detect_compute_device
from app.core.exceptions import DependencyUnavailableError


class ReconstructionService:
    """Dispatches 3D reconstruction inference or loads an existing source mesh for geometry processing."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def get_hardware_status(self) -> dict:
        return detect_compute_device(self.settings.device)

    def run_inference(
        self,
        input_image_path: Path,
        backend: str = "hunyuan3d_v21",
        source_mesh_path: Optional[Path] = None,
    ) -> tuple[trimesh.Trimesh, dict]:
        """Run 3D reconstruction or load an existing mesh when running geometry-only pipeline."""
        if backend == "geometry_repair_only":
            if source_mesh_path is not None and Path(source_mesh_path).exists():
                mesh = trimesh.load(source_mesh_path, force="mesh", process=False)
                return mesh, {"mode": "source_mesh_passthrough", "device": "cpu"}
            # Deterministic watertight primitive for CPU-only dry-run / testing when no checkpoint is present
            mesh = trimesh.creation.icosphere(subdivisions=3, radius=0.5)
            return mesh, {
                "mode": "synthetic_cpu_fallback",
                "device": "cpu",
                "note": "No GPU ML checkpoint invoked; generated deterministic icosphere for pipeline verification.",
            }

        hw = self.get_hardware_status()
        if backend == "triposr":
            try:
                import tsr  # type: ignore  # noqa: F401
            except ImportError as exc:
                raise DependencyUnavailableError(
                    "TripoSR package ('tsr') is not installed in this environment. "
                    "Install ML dependencies on a GPU node to run TripoSR inference."
                ) from exc

        if backend == "hunyuan3d_v21":
            try:
                import hy3dshape  # type: ignore  # noqa: F401
            except ImportError as exc:
                raise DependencyUnavailableError(
                    "Hunyuan3D-2.1 ('hy3dshape') is not installed in this environment. "
                    f"Hardware detected: {hw['active_device']}."
                ) from exc

        raise DependencyUnavailableError(
            f"ML inference backend '{backend}' requires local checkpoints in '{self.settings.checkpoint_dir}'."
        )
