"""Dedicated GPU Inference Adapter for TripoSR and Hunyuan3D-2.1.

Preserves all verified notebook & local hardware engineering fixes:
- Automatically registers `third_party/TripoSR` on `sys.path` (including CPU `torchmcubes.py`).
- Resolves existing Hugging Face cached TripoSR checkpoint (`local_files_only=True`) without duplicate downloads.
- Loads and caches the model once across requests.
- 4 GB VRAM memory-conscious execution: `torch.inference_mode()`, optional CUDA autocast with
  numerical finiteness check, configurable `chunk_size` and `mc_resolution`, peak VRAM telemetry,
  explicit `gc.collect()` + `torch.cuda.empty_cache()` cleanup, and graceful `OutOfMemoryError` handling.
- Cell 517 (V15.1): Hunyuan3DDiTFlowMatchingPipeline.to(device) mutates in place and returns None.
- Never silently substitutes an apple, sphere, or sample mesh when neural weights are unavailable.
"""

from __future__ import annotations

import gc
import sys
import time
from pathlib import Path
from typing import Any, Optional

import numpy as np
import trimesh
from PIL import Image

from app.config import Settings, detect_compute_device
from app.core.exceptions import (
    DependencyUnavailableError,
    MeshValidationError,
    ModelExecutionError,
)
from app.core.logging import get_logger
from app.services.color_management import load_image_srgb

logger = get_logger("isaii.gpu_adapter")


class GPUInferenceAdapter:
    """Loads and executes TripoSR or Hunyuan3D-2.1 on CUDA GPU with strict image conditioning."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._triposr_model: Any = None
        self._triposr_checkpoint_path: Optional[str] = None
        self._hunyuan_pipeline: Any = None

    def _ensure_triposr_on_path(self) -> None:
        repo = self.settings.triposr_local_dir.resolve()
        if repo.exists() and str(repo) not in sys.path:
            sys.path.insert(0, str(repo))

    def resolve_triposr_checkpoint(self) -> tuple[str, str]:
        """Resolve local cached TripoSR config & checkpoint without downloading duplicates."""
        from huggingface_hub import hf_hub_download  # type: ignore

        try:
            cfg_path = hf_hub_download(
                repo_id=self.settings.triposr_repo,
                filename="config.yaml",
                local_files_only=True,
            )
            ckpt_path = hf_hub_download(
                repo_id=self.settings.triposr_repo,
                filename="model.ckpt",
                local_files_only=True,
            )
            return str(Path(cfg_path).parent), ckpt_path
        except Exception as exc:
            raise DependencyUnavailableError(
                f"Local TripoSR checkpoint not found in Hugging Face cache for '{self.settings.triposr_repo}'. "
                "Do not duplicate weights; verify HF cache or checkpoint directory."
            ) from exc

    def check_availability(self, backend: str) -> dict:
        """Inspect CUDA hardware, installed ML packages, and local checkpoint availability."""
        hw = detect_compute_device(self.settings.device)
        pkg_ok = False
        missing = []

        try:
            import torch  # type: ignore  # noqa: F401
        except ImportError:
            missing.append("torch")

        if backend == "triposr":
            self._ensure_triposr_on_path()
            try:
                import tsr  # type: ignore  # noqa: F401

                pkg_ok = True
            except ImportError:
                missing.append("tsr (third_party/TripoSR)")
        elif backend == "hunyuan3d_v21":
            try:
                import hy3dshape  # type: ignore  # noqa: F401

                pkg_ok = True
            except ImportError:
                missing.append("hy3dshape (Tencent-Hunyuan/Hunyuan3D-2.1)")
        else:
            raise ValueError(f"Unsupported neural backend: {backend}")

        return {
            "backend": backend,
            "hardware": hw,
            "packages_available": pkg_ok and "torch" not in missing,
            "missing_dependencies": missing,
        }

    def run(
        self,
        backend: str,
        image_path: Path,
        cond_meta: dict,
        job_id: str = "manual",
        mc_resolution: Optional[int] = None,
        chunk_size: Optional[int] = None,
        use_autocast: Optional[bool] = None,
        num_inference_steps: int = 30,
        guidance_scale: float = 5.0,
        octree_resolution: int = 256,
        num_chunks: int = 2000,
    ) -> tuple[trimesh.Trimesh, dict]:
        """Execute image-conditioned neural 3D inference on the uploaded image."""
        p = Path(image_path)
        if not p.exists():
            raise MeshValidationError(f"Conditioning image does not exist: {p}")

        status = self.check_availability(backend)
        if not status["packages_available"]:
            missing_str = ", ".join(status["missing_dependencies"])
            raise DependencyUnavailableError(
                f"Neural backend '{backend}' cannot run on this host: missing {missing_str}. "
                f"Detected device: {status['hardware']['active_device']}. "
                "Install the required neural dependencies or select an available backend."
            )

        if not status["hardware"]["cuda_available"] and self.settings.device != "cpu":
            raise DependencyUnavailableError(
                f"Neural backend '{backend}' requires a CUDA GPU, but cuda_available=False on this host."
            )

        device = status["hardware"]["active_device"]
        resolved_mc = mc_resolution if mc_resolution is not None else self.settings.triposr_mc_resolution
        resolved_chunk = chunk_size if chunk_size is not None else self.settings.triposr_chunk_size
        resolved_autocast = use_autocast if use_autocast is not None else self.settings.triposr_use_autocast

        rgba, _ = load_image_srgb(p)
        # Hard-threshold soft rembg alpha fringe (< 128 -> 0) before 50% gray compositing
        # to prevent grey halo artifacts around object boundaries.
        r_arr = np.array(rgba, dtype=np.uint8, copy=True)
        a_f = np.where(r_arr[:, :, 3:4] >= 128, r_arr[:, :, 3:4] / 255.0, 0.0)
        comp = r_arr[:, :, :3].astype(np.float32) * a_f + (1.0 - a_f) * 127.5
        input_image = Image.fromarray(np.clip(np.round(comp), 0, 255).astype(np.uint8), mode="RGB")

        t0 = time.perf_counter()
        if backend == "triposr":
            mesh, model_meta = self._run_triposr(
                input_image,
                device=device,
                mc_resolution=resolved_mc,
                chunk_size=resolved_chunk,
                use_autocast=resolved_autocast,
            )
        elif backend == "hunyuan3d_v21":
            mesh, model_meta = self._run_hunyuan3d(
                input_image,
                device=device,
                num_inference_steps=num_inference_steps,
                guidance_scale=guidance_scale,
                octree_resolution=octree_resolution,
                num_chunks=num_chunks,
            )
        else:
            raise ValueError(f"Unsupported neural backend: {backend}")

        duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        if len(mesh.vertices) == 0 or len(mesh.faces) == 0:
            raise MeshValidationError(f"Neural backend '{backend}' returned an empty mesh.")

        meta = {
            "mode": f"neural_{backend}",
            "reconstruction_tier": "neural_3d",
            "is_neural_reconstruction": True,
            "job_id": job_id,
            "inference_device": device,
            "inference_duration_ms": duration_ms,
            "input_sha256": cond_meta["sha256"],
            "input_filename": cond_meta["filename"],
            "input_dimensions": cond_meta["image_dimensions"],
            "tensor_shape": cond_meta["tensor_shape"],
            "preprocessing_config": {
                "mc_resolution": resolved_mc,
                "chunk_size": resolved_chunk,
                "use_autocast": resolved_autocast,
            },
            **model_meta,
        }
        return mesh, meta

    def _run_triposr(
        self,
        image: Image.Image,
        device: str,
        mc_resolution: int,
        chunk_size: int,
        use_autocast: bool,
    ) -> tuple[trimesh.Trimesh, dict]:
        import torch  # type: ignore
        from tsr.system import TSR  # type: ignore

        snapshot_dir, ckpt_path = self.resolve_triposr_checkpoint()
        if self._triposr_model is None:
            logger.info("Loading TripoSR from local cached snapshot: %s", ckpt_path)
            model = TSR.from_pretrained(
                snapshot_dir,
                config_name="config.yaml",
                weight_name="model.ckpt",
            )
            model.eval()
            model.to(device)
            self._triposr_model = model
            self._triposr_checkpoint_path = ckpt_path

        self._triposr_model.renderer.set_chunk_size(chunk_size)

        is_cuda = device.startswith("cuda") and torch.cuda.is_available()
        if is_cuda:
            torch.cuda.reset_peak_memory_stats()

        scene_codes = None
        meshes = None
        autocast_used = bool(is_cuda and use_autocast)

        try:
            with torch.inference_mode():
                if autocast_used:
                    with torch.amp.autocast("cuda", dtype=torch.float16):
                        scene_codes = self._triposr_model([image], device=device)
                    scene_codes = scene_codes.float()
                    if not torch.isfinite(scene_codes).all():
                        logger.warning("TripoSR autocast produced non-finite scene_codes; retrying in float32.")
                        autocast_used = False
                        del scene_codes
                        torch.cuda.empty_cache()
                        scene_codes = self._triposr_model([image], device=device)
                else:
                    scene_codes = self._triposr_model([image], device=device)

                meshes = self._triposr_model.extract_mesh(
                    scene_codes,
                    has_vertex_color=True,
                    resolution=mc_resolution,
                )
        except torch.cuda.OutOfMemoryError as exc:
            if scene_codes is not None:
                del scene_codes
            gc.collect()
            if is_cuda:
                torch.cuda.empty_cache()
            raise MeshValidationError(
                f"CUDA OutOfMemoryError during TripoSR inference (mc_resolution={mc_resolution}, "
                f"chunk_size={chunk_size}). Lower mc_resolution or chunk_size and retry."
            ) from exc
        finally:
            peak_vram_mb = (
                round(torch.cuda.max_memory_allocated() / (1024.0 * 1024.0), 2) if is_cuda else 0.0
            )
            if scene_codes is not None:
                del scene_codes
            gc.collect()
            if is_cuda:
                torch.cuda.empty_cache()

        mesh = meshes[0]
        if not isinstance(mesh, trimesh.Trimesh):
            raise MeshValidationError("TripoSR extract_mesh did not return a Trimesh.")

        # Ensure vertex colors are valid uint8 RGBA for clean GLB export
        vc_u8 = None
        if hasattr(mesh.visual, "vertex_colors") and mesh.visual.vertex_colors is not None:
            vc = np.asarray(mesh.visual.vertex_colors)
            if vc.dtype != np.uint8:
                vc_u8 = np.clip(vc * 255.0, 0, 255).astype(np.uint8)
            else:
                vc_u8 = vc.copy()

        # Transform from TripoSR canonical frame (+X up, +Y right, -Z front)
        # to glTF/Three.js standard frame (+Y up, +X right, +Z front) via SO(3) rotation [Y, X, -Z] (det=+1)
        v_raw = np.asarray(mesh.vertices, dtype=np.float64)
        v_gltf = np.column_stack([v_raw[:, 1], v_raw[:, 0], -v_raw[:, 2]])
        f_gltf = np.asarray(mesh.faces, dtype=np.int64).copy()
        mesh = trimesh.Trimesh(vertices=v_gltf, faces=f_gltf, vertex_colors=vc_u8, process=False)
        mesh.fix_normals()

        return mesh, {
            "model_version": self.settings.triposr_repo,
            "checkpoint_version": Path(ckpt_path).parent.name,
            "checkpoint_path": ckpt_path,
            "autocast_fp16": autocast_used,
            "peak_gpu_memory_mb": peak_vram_mb,
            "marching_cubes_backend": "cpu_skimage_torchmcubes",
            "coordinate_transform": "tsr_to_gltf_y_up_so3_yx_negz",
        }

    def _run_hunyuan3d(
        self,
        image: Image.Image,
        device: str,
        num_inference_steps: int,
        guidance_scale: float,
        octree_resolution: int,
        num_chunks: int,
    ) -> tuple[trimesh.Trimesh, dict]:
        import torch  # type: ignore
        from hy3dshape.pipelines import Hunyuan3DDiTFlowMatchingPipeline  # type: ignore

        try:
            if self._hunyuan_pipeline is None:
                dtype = torch.float16 if device.startswith("cuda") else torch.float32
                pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained(
                    self.settings.hunyuan3d_repo,
                    device=device,
                    dtype=dtype,
                    use_safetensors=False,
                    variant="fp16" if dtype == torch.float16 else None,
                )
                pipe.to(device)
                self._hunyuan_pipeline = pipe

            result = self._hunyuan_pipeline(
                image=image,
                num_inference_steps=num_inference_steps,
                guidance_scale=guidance_scale,
                octree_resolution=octree_resolution,
                num_chunks=num_chunks,
                output_type="trimesh",
            )
        except torch.cuda.OutOfMemoryError as exc:
            self._hunyuan_pipeline = None
            gc.collect()
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
            raise ModelExecutionError(
                "CUDA OutOfMemoryError during Hunyuan3D-2.1 inference: "
                "available GPU VRAM is insufficient for Hunyuan3D-2.1."
            ) from exc
        except (DependencyUnavailableError, MeshValidationError, ModelExecutionError):
            raise
        except Exception as exc:
            raise ModelExecutionError(f"Hunyuan3D-2.1 inference failed: {exc}") from exc
        finally:
            if device.startswith("cuda") and torch.cuda.is_available():
                torch.cuda.empty_cache()

        mesh: Optional[trimesh.Trimesh] = None
        if isinstance(result, trimesh.Trimesh):
            mesh = result
        elif isinstance(result, (list, tuple)) and result:
            first = result[0]
            mesh = first[0] if isinstance(first, (list, tuple)) and first else first
        elif hasattr(result, "meshes") and result.meshes:
            mesh = result.meshes[0]

        if not isinstance(mesh, trimesh.Trimesh):
            raise MeshValidationError("Hunyuan3D-2.1 pipeline did not return a valid Trimesh.")

        return mesh, {
            "model_version": self.settings.hunyuan3d_repo,
            "checkpoint_version": "hunyuan3d-dit-v2-1/model.fp16.ckpt",
        }
