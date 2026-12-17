"""Pydantic request/response schemas and validation report contracts for ISAII."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class CandidateStatus(str, Enum):
    ORIGINAL_SOURCE = "original_source"
    EXPERIMENTAL = "experimental_candidate"
    VALIDATED = "validated_candidate"
    REJECTED = "rejected_candidate"
    APPROVED_FALLBACK = "approved_fallback"
    PRODUCTION = "production_candidate"


class OverallValidationStatus(str, Enum):
    PASS = "PASS"
    FAIL = "FAIL"
    NEEDS_REVIEW = "NEEDS_REVIEW"


class StageStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    SKIPPED = "skipped"
    FAILED = "failed"


class JobStatus(str, Enum):
    QUEUED = "queued"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"


class TopologyReport(BaseModel):
    vertex_count: int
    face_count: int
    connected_components: int
    is_watertight: bool
    is_winding_consistent: bool
    boundary_edges: int
    nonmanifold_edges: int
    directed_winding_conflicts: int = 0
    euler_number: int
    degenerate_faces: int
    duplicate_faces: int
    unreferenced_vertices: int
    signed_volume: Optional[float] = None
    surface_area: Optional[float] = None


class GeometryReport(BaseModel):
    triangle_quality_min: float
    triangle_quality_p05: float
    triangle_quality_median: float
    triangle_quality_mean: float
    faces_below_005: int
    faces_below_010: int
    dihedral_p50_deg: float
    dihedral_p95_deg: float
    dihedral_max_deg: float
    edges_above_30_deg: int
    edges_above_90_deg: int
    edges_above_150_deg: int
    normal_deviation_mean_deg: Optional[float] = None
    normal_deviation_median_deg: Optional[float] = None
    normal_deviation_p95_deg: Optional[float] = None
    normal_deviation_max_deg: Optional[float] = None
    faces_inverted_above_90_deg: Optional[int] = None
    faces_near_reversal_above_150_deg: Optional[int] = None
    symmetric_chamfer_distance: Optional[float] = None
    hausdorff_distance: Optional[float] = None
    point_to_surface_mean: Optional[float] = None
    point_to_surface_p95: Optional[float] = None


class ShapeFidelityReport(BaseModel):
    bounds_min: List[float]
    bounds_max: List[float]
    dimensions: List[float]
    bounding_box_deviation: Optional[float] = None
    dimensional_deviation: Optional[List[float]] = None
    has_ground_truth_reference: bool = False
    accuracy_verified: bool = False
    accuracy_note: str = (
        "No ground-truth reference scan supplied; true geometric accuracy cannot be verified."
    )


class TextureReport(BaseModel):
    has_uv: bool = False
    has_material: bool = False
    texture_count: int = 0


class ExportValidationReport(BaseModel):
    glb_exported: bool = False
    ply_exported: bool = False
    glb_reload_valid: bool = False
    reloaded_vertex_count: Optional[int] = None
    reloaded_face_count: Optional[int] = None
    reloaded_watertight: Optional[bool] = None
    reloaded_winding_consistent: Optional[bool] = None


class MeshValidationReport(BaseModel):
    candidate_id: str
    source_version: str
    topology: TopologyReport
    geometry: GeometryReport
    shape_fidelity: ShapeFidelityReport
    texture: TextureReport
    export_validation: ExportValidationReport
    quality_dimensions: Dict[str, Any] = Field(default_factory=dict)
    overall_status: OverallValidationStatus
    limitations: List[str] = Field(default_factory=list)


class MeshCandidate(BaseModel):
    candidate_id: str
    project_id: Optional[str] = None
    source_id: Optional[str] = None
    algorithm_version: str
    status: CandidateStatus
    created_at: str = Field(default_factory=utc_now_iso)
    processing_config: Dict[str, Any] = Field(default_factory=dict)
    artifact_paths: Dict[str, str] = Field(default_factory=dict)
    validation_report: Optional[MeshValidationReport] = None
    notes: Optional[str] = None


class ProjectCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    object_category: str = Field(default="apple", min_length=1, max_length=64)
    description: Optional[str] = None


class ProjectRecord(BaseModel):
    project_id: str
    name: str
    object_category: str
    description: Optional[str] = None
    created_at: str = Field(default_factory=utc_now_iso)
    input_image_artifact_id: Optional[str] = None
    candidate_ids: List[str] = Field(default_factory=list)
    active_candidate_id: Optional[str] = None


class PipelineStageRecord(BaseModel):
    stage_number: int
    name: str
    status: StageStatus = StageStatus.PENDING
    duration_ms: Optional[float] = None
    message: Optional[str] = None
    outputs: Dict[str, Any] = Field(default_factory=dict)


class ReconstructionRequest(BaseModel):
    project_id: str
    image_artifact_id: Optional[str] = None
    backend: str = Field(default="triposr")
    backends: Optional[List[str]] = None
    segmentation_method: str = Field(default="grabcut_v13")
    enable_experimental_repair: bool = False
    reference_mesh_id: Optional[str] = None


class ReconstructionJob(BaseModel):
    job_id: str
    project_id: str
    selected_backend: str = "triposr"
    status: JobStatus = JobStatus.QUEUED
    created_at: str = Field(default_factory=utc_now_iso)
    updated_at: str = Field(default_factory=utc_now_iso)
    current_stage: Optional[str] = None
    progress_percent: float = 0.0
    stages: List[PipelineStageRecord] = Field(default_factory=list)
    result_candidate_id: Optional[str] = None
    error: Optional[str] = None


class ModelRegistryEntry(BaseModel):
    model_id: str
    display_name: str
    supported_inference_modes: List[str] = Field(default_factory=list)
    required_vram_gb: float = 0.0
    requires_cuda: bool = False
    checkpoint_available: bool = False
    checkpoint_status: str = "unknown"
    checkpoint_detail: str = ""
    packages_available: bool = False
    missing_dependencies: List[str] = Field(default_factory=list)
    device_compatible: bool = False
    supported_input_formats: List[str] = Field(default_factory=list)
    initialization_status: str = "uninitialized"
    compatible: bool = False
    warnings: List[str] = Field(default_factory=list)


class ModelRegistryResponse(BaseModel):
    active_model_id: Optional[str] = None
    exclusive_mode: bool = True
    hardware: Dict[str, Any] = Field(default_factory=dict)
    models: List[ModelRegistryEntry] = Field(default_factory=list)


class ArtifactRecord(BaseModel):
    artifact_id: str
    name: str
    kind: str
    path: str
    size_bytes: int
    created_at: str = Field(default_factory=utc_now_iso)
    immutable: bool = True
    metadata: Dict[str, Any] = Field(default_factory=dict)


class SceneObjectPlacement(BaseModel):
    mesh_id: str
    label: Optional[str] = None
    position: List[float] = Field(default_factory=lambda: [0.0, 0.0, 0.0], min_length=3, max_length=3)
    rotation_deg: List[float] = Field(default_factory=lambda: [0.0, 0.0, 0.0], min_length=3, max_length=3)
    normalize_scale: bool = True
    target_extent: float = Field(default=1.0, gt=0.0)


class SceneComposeRequest(BaseModel):
    scene_name: str = Field(default="isaii_scene", min_length=1, max_length=120)
    objects: List[SceneObjectPlacement] = Field(..., min_length=1, max_length=16)
    min_separation: float = Field(default=0.1, ge=0.0)
    destructive_merge: bool = False


class SceneComposeResponse(BaseModel):
    scene_id: str
    scene_name: str
    object_count: int
    object_identities: List[Dict[str, Any]]
    bounds_min: List[float]
    bounds_max: List[float]
    scene_dimensions: List[float]
    glb_artifact_id: str
    reload_valid: bool
    warnings: List[str] = Field(default_factory=list)
