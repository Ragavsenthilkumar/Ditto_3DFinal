"""TripoSR inference engine preserving the verified notebook CLI pipeline."""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Optional

from app.core.config import Settings, get_settings
from app.models.loader import TripoSRModelLoader, get_model_loader
from app.utils.logger import get_logger, write_job_log

logger = get_logger("ditto3d.engine")

# Serialize GPU reconstruction runs to prevent OOM on single-GPU machines.
_INFERENCE_LOCK = threading.Lock()


@dataclass
class ReconstructionResult:
    glb_path: Path
    log_path: Path
    duration_seconds: float
    device_used: str


class TripoSREngine:
    """Executes genuine TripoSR 3D reconstruction from a 2D product image."""

    def __init__(
        self,
        settings: Optional[Settings] = None,
        loader: Optional[TripoSRModelLoader] = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.loader = loader or get_model_loader()

    def reconstruct(
        self,
        input_image: Path,
        output_dir: Path,
        output_glb_path: Path,
        chunk_size: Optional[int] = None,
        mc_resolution: Optional[int] = None,
        foreground_ratio: Optional[float] = None,
        remove_background: bool = True,
        stage_callback: Optional[Callable[[str], None]] = None,
    ) -> ReconstructionResult:
        """Run TripoSR run.py and export the reconstructed GLB."""
        if not input_image.is_file():
            raise FileNotFoundError(f"Input image not found: {input_image}")

        status = self.loader.ensure_ready_for_inference()
        triposr_dir = status.triposr_repo_path
        device = status.resolved_device
        model_source = status.model_source

        work_dir = output_dir / "triposr_work"
        if work_dir.exists():
            shutil.rmtree(work_dir)
        work_dir.mkdir(parents=True, exist_ok=True)

        resolved_chunk = chunk_size or self.settings.DITTO3D_CHUNK_SIZE
        resolved_mc = mc_resolution or self.settings.DITTO3D_MC_RESOLUTION
        resolved_fg = foreground_ratio or self.settings.DITTO3D_FOREGROUND_RATIO

        command = [
            sys.executable,
            "run.py",
            str(input_image.resolve()),
            "--device",
            device,
            "--pretrained-model-name-or-path",
            model_source,
            "--chunk-size",
            str(resolved_chunk),
            "--mc-resolution",
            str(resolved_mc),
            "--foreground-ratio",
            str(resolved_fg),
            "--output-dir",
            str(work_dir.resolve()),
            "--model-save-format",
            "glb",
        ]

        if not remove_background:
            command.append("--no-remove-bg")

        env = os.environ.copy()
        env["PYTHONUNBUFFERED"] = "1"

        log_path = output_dir / "generation.log"
        start_time = time.time()

        if stage_callback:
            stage_callback("Waiting for GPU reconstruction slot")

        with _INFERENCE_LOCK:
            if stage_callback:
                stage_callback(f"Running TripoSR reconstruction on {device}")

            logger.info("Executing TripoSR: %s", " ".join(command))
            process = subprocess.run(
                command,
                cwd=str(triposr_dir),
                env=env,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                encoding="utf-8",
                errors="replace",
            )

        duration = round(time.time() - start_time, 2)
        output_log = process.stdout or ""
        write_job_log(log_path, output_log)

        if process.returncode != 0:
            tail = output_log[-3000:] if output_log else "No output captured."
            raise RuntimeError(
                f"TripoSR exited with code {process.returncode}. Log tail:\n{tail}"
            )

        if stage_callback:
            stage_callback("Locating exported GLB geometry")

        glb_files = list(work_dir.rglob("*.glb"))
        if not glb_files:
            raise FileNotFoundError(
                "TripoSR completed without producing a GLB file. Check generation.log."
            )

        source_glb = max(glb_files, key=lambda p: p.stat().st_size)
        output_glb_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source_glb, output_glb_path)

        return ReconstructionResult(
            glb_path=output_glb_path,
            log_path=log_path,
            duration_seconds=duration,
            device_used=device,
        )
