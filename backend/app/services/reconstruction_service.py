"""Coordinates image lookup, TripoSR reconstruction, and mesh validation."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Optional

from app.core.paths import StoragePaths
from app.models.triposr_engine import TripoSREngine
from app.schemas.responses import MeshInfo
from app.services.image_service import ImageService
from app.services.mesh_service import MeshService
from app.utils.file_manager import file_size_mb


@dataclass
class WorkflowOutput:
    glb_path: Path
    glb_size_mb: float
    mesh_info: MeshInfo
    duration_seconds: float
    device_used: str


class ReconstructionService:
    """Orchestrates end-to-end 2D image to validated 3D GLB reconstruction."""

    def __init__(
        self,
        image_service: Optional[ImageService] = None,
        engine: Optional[TripoSREngine] = None,
        mesh_service: Optional[MeshService] = None,
        paths: Optional[StoragePaths] = None,
    ) -> None:
        self.paths = paths or StoragePaths()
        self.image_service = image_service or ImageService(paths=self.paths)
        self.engine = engine or TripoSREngine()
        self.mesh_service = mesh_service or MeshService()

    def run_single(
        self,
        job_id: str,
        upload_id: str,
        chunk_size: int,
        mc_resolution: int,
        foreground_ratio: float,
        remove_background: bool,
        stage_callback: Optional[Callable[[str], None]] = None,
    ) -> WorkflowOutput:
        """Execute full reconstruction + geometry validation for one upload."""
        if stage_callback:
            stage_callback("Validating input image")

        input_image = self.image_service.get_upload_image_path(upload_id)
        job_dir = self.paths.generation_dir(job_id)
        output_glb = job_dir / "model.glb"

        result = self.engine.reconstruct(
            input_image=input_image,
            output_dir=job_dir,
            output_glb_path=output_glb,
            chunk_size=chunk_size,
            mc_resolution=mc_resolution,
            foreground_ratio=foreground_ratio,
            remove_background=remove_background,
            stage_callback=stage_callback,
        )

        if stage_callback:
            stage_callback("Normalizing model orientation and validating geometry")

        self.mesh_service.postprocess_triposr_glb(result.glb_path)
        mesh_info = self.mesh_service.validate_glb(result.glb_path)
        size_mb = file_size_mb(result.glb_path)

        return WorkflowOutput(
            glb_path=result.glb_path,
            glb_size_mb=size_mb,
            mesh_info=mesh_info,
            duration_seconds=result.duration_seconds,
            device_used=result.device_used,
        )
