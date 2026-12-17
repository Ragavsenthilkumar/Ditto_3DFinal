"""Application configuration and hardware detection for ISAII backend."""

from __future__ import annotations

import os
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def detect_compute_device(preferred: str = "auto") -> dict:
    """Detect available compute hardware without assuming a GPU exists."""
    pref = (preferred or "auto").strip().lower()
    cuda_available = False
    device_name = "cpu"
    gpu_count = 0

    try:
        import torch  # type: ignore

        cuda_available = bool(torch.cuda.is_available())
        if cuda_available:
            gpu_count = int(torch.cuda.device_count())
            device_name = torch.cuda.get_device_name(0)
    except Exception:
        cuda_available = False

    if pref == "cpu":
        active = "cpu"
    elif pref.startswith("cuda") and cuda_available:
        active = pref
    elif pref == "auto":
        active = "cuda:0" if cuda_available else "cpu"
    else:
        active = "cpu"

    return {
        "requested": pref,
        "active_device": active,
        "cuda_available": cuda_available,
        "gpu_count": gpu_count,
        "device_name": device_name,
    }


class Settings(BaseSettings):
    """Centralized, environment-configurable settings for ISAII."""

    model_config = SettingsConfigDict(
        env_prefix="ISAII_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "ISAII 3D Reconstruction Backend"
    env: str = "development"
    host: str = "0.0.0.0"
    port: int = 8000
    allowed_origins: str = "http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173"

    storage_root: Path = Field(default=Path("./data"))
    input_dir: Path = Field(default=Path("./data/inputs"))
    checkpoint_dir: Path = Field(default=Path("./data/checkpoints"))
    temp_dir: Path = Field(default=Path("./data/temp"))
    generated_mesh_dir: Path = Field(default=Path("./data/meshes"))
    report_dir: Path = Field(default=Path("./data/reports"))
    production_dir: Path = Field(default=Path("./data/production"))
    scene_dir: Path = Field(default=Path("./data/scenes"))

    device: str = "auto"
    triposr_repo: str = "stabilityai/TripoSR"
    triposr_local_dir: Path = Field(default=Path("./third_party/TripoSR"))
    triposr_mc_resolution: int = 128
    triposr_chunk_size: int = 2048
    triposr_use_autocast: bool = True
    hunyuan3d_repo: str = "tencent/Hunyuan3D-2.1"
    sam_model: str = "facebook/sam-vit-base"

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    def ensure_directories(self) -> None:
        for d in (
            self.storage_root,
            self.input_dir,
            self.checkpoint_dir,
            self.temp_dir,
            self.generated_mesh_dir,
            self.report_dir,
            self.production_dir,
            self.scene_dir,
        ):
            d.mkdir(parents=True, exist_ok=True)


def get_settings() -> Settings:
    settings = Settings()
    settings.ensure_directories()
    return settings
