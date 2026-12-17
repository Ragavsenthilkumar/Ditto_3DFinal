"""Response schemas for Ditto3D API."""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from app.schemas.generation import JobStatus


class HealthResponse(BaseModel):
    status: str
    app_name: str
    python_version: str
    torch_installed: bool
    torch_version: Optional[str] = None
    cuda_available: bool = False
    gpu_name: Optional[str] = None
    triposr_repo_available: bool = False
    model_checkpoint_status: str
    torchmcubes_available: bool = False
    rembg_available: bool = False


class UploadResponse(BaseModel):
    upload_id: str
    filename: str
    size_bytes: int
    width: int
    height: int
    format: str
    preview_url: str


class MeshInfo(BaseModel):
    vertices: int
    faces: int
    watertight: bool
    winding_consistent: bool
    euler_number: Optional[int] = None
    connected_components: Optional[int] = None
    bounds: Optional[List[List[float]]] = None
    extents: Optional[List[float]] = None
    surface_area: Optional[float] = None
    volume: Optional[float] = None


class GenerationJobResponse(BaseModel):
    job_id: str
    upload_id: str
    status: JobStatus
    stage: str
    model_name: str
    created_at: str
    updated_at: str
    error: Optional[str] = None
    output_available: bool = False
    glb_size_mb: Optional[float] = None
    mesh_info: Optional[MeshInfo] = None
    download_url: Optional[str] = None
    preview_image_url: Optional[str] = None


class BatchItemStatus(BaseModel):
    upload_id: str
    job_id: str
    model_name: str
    status: JobStatus
    stage: str
    error: Optional[str] = None
    glb_size_mb: Optional[float] = None
    mesh_info: Optional[MeshInfo] = None
    download_url: Optional[str] = None


class BatchGenerationResponse(BaseModel):
    batch_id: str
    status: JobStatus
    total: int
    completed: int
    succeeded: int
    failed: int
    created_at: str
    updated_at: str
    items: List[BatchItemStatus]
    zip_available: bool = False
    zip_download_url: Optional[str] = None
    report_url: Optional[str] = None


class HistoryItem(BaseModel):
    job_id: str
    model_name: str
    status: JobStatus
    created_at: str
    glb_size_mb: Optional[float] = None
    mesh_info: Optional[MeshInfo] = None
    download_url: Optional[str] = None
    preview_image_url: Optional[str] = None


class HistoryListResponse(BaseModel):
    total: int
    items: List[HistoryItem]
    stats: Dict[str, Any]
