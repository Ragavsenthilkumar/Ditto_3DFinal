"""Request and job schemas for 3D generation."""

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class JobStatus(str, Enum):
    QUEUED = "queued"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"


class GenerationRequest(BaseModel):
    upload_id: str = Field(..., description="Identifier returned by /api/upload")
    model_name: Optional[str] = Field(
        default=None, description="Optional display name for the generated 3D model"
    )
    chunk_size: int = Field(default=4096, ge=512, le=16384)
    mc_resolution: int = Field(default=256, ge=64, le=512)
    foreground_ratio: float = Field(default=0.85, ge=0.5, le=1.0)
    remove_background: bool = Field(default=True)


class BatchGenerationRequest(BaseModel):
    upload_ids: List[str] = Field(..., min_length=1)
    chunk_size: int = Field(default=4096, ge=512, le=16384)
    mc_resolution: int = Field(default=256, ge=64, le=512)
    foreground_ratio: float = Field(default=0.85, ge=0.5, le=1.0)
    remove_background: bool = Field(default=True)
