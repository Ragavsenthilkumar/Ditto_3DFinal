"""Dependency injection container for ISAII FastAPI application."""

from __future__ import annotations

from functools import lru_cache

from app.config import Settings, get_settings
from app.services.export_service import ExportService
from app.services.geometry_validation_service import GeometryValidationService
from app.services.mesh_cleaning_service import MeshCleaningService
from app.services.mesh_repair_service import MeshRepairService
from app.services.pipeline_orchestrator import PipelineOrchestrator
from app.services.reconstruction_service import ReconstructionService
from app.services.scene_service import SceneService
from app.services.segmentation_service import SegmentationService
from app.storage.artifact_manager import ArtifactManager
from app.storage.project_manager import ProjectManager


class AppContainer:
    """Holds singleton service instances wired to Settings."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.projects = ProjectManager(settings.storage_root)
        self.artifacts = ArtifactManager(settings.storage_root)
        self.segmentation = SegmentationService(rembg_home=settings.checkpoint_dir / "rembg")
        self.reconstruction = ReconstructionService(settings)
        self.model_manager = self.reconstruction.model_manager
        self.cleaning = MeshCleaningService()
        self.repair = MeshRepairService()
        self.validation = GeometryValidationService()
        self.export = ExportService()
        self.scenes = SceneService(settings.scene_dir, self.export)
        self.orchestrator = PipelineOrchestrator(
            settings=settings,
            project_manager=self.projects,
            artifact_manager=self.artifacts,
            segmentation_service=self.segmentation,
            reconstruction_service=self.reconstruction,
            cleaning_service=self.cleaning,
            repair_service=self.repair,
            validation_service=self.validation,
            export_service=self.export,
        )


@lru_cache(maxsize=1)
def get_container() -> AppContainer:
    return AppContainer(get_settings())
