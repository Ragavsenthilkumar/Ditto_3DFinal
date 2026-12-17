"""Global Model Selection and Execution Manager for ISAII.

Enforces:
- Exclusive single-model selection per reconstruction job (never loads or runs
  TripoSR and Hunyuan3D-2.1 together).
- Central model registry with VRAM requirements, checkpoint status, device
  compatibility, supported input formats, and initialization state.
- Pre-flight hardware/dependency/checkpoint validation before inference begins
  (no silent fallback to another model).
- Safe GPU memory release when switching between neural engines.
"""

from __future__ import annotations

import gc
import re
import threading
from pathlib import Path
from typing import TYPE_CHECKING, Any, Dict, List, Optional

from app.config import Settings, detect_compute_device
from app.core.exceptions import (
    DependencyUnavailableError,
    InsufficientVRAMError,
    ModelSelectionConflictError,
)
from app.core.logging import get_logger
from app.core.schemas import ModelRegistryEntry, ModelRegistryResponse

if TYPE_CHECKING:
    from app.ml.gpu_inference_adapter import GPUInferenceAdapter

logger = get_logger("isaii.model_manager")

_MULTI_MODEL_SPLIT_RE = re.compile(r"[,+|&/\s]+")

MODEL_SPECS: Dict[str, Dict[str, Any]] = {
    "triposr": {
        "display_name": "TripoSR Neural 3D",
        "supported_inference_modes": ["single_image_neural_3d"],
        "required_vram_gb": 2.8,
        "requires_cuda": True,
        "supported_input_formats": ["image/png", "image/jpeg", "image/webp"],
    },
    "hunyuan3d_v21": {
        "display_name": "Hunyuan3D-2.1 Neural 3D",
        "supported_inference_modes": ["single_image_neural_3d", "pbr_texture_synthesis"],
        "required_vram_gb": 6.8,
        "requires_cuda": True,
        "supported_input_formats": ["image/png", "image/jpeg", "image/webp"],
    },
    "hybrid": {
        "display_name": "Hybrid Dual-Branch (TripoSR GPU + CPU Texture)",
        "supported_inference_modes": ["hybrid_gpu_geometry_cpu_appearance"],
        "required_vram_gb": 2.8,
        "requires_cuda": True,
        "supported_input_formats": ["image/png", "image/jpeg", "image/webp"],
        "gpu_engine": "triposr",
    },
    "geometry_repair_only": {
        "display_name": "Limited CPU Silhouette Fallback",
        "supported_inference_modes": ["cpu_silhouette_extrusion"],
        "required_vram_gb": 0.0,
        "requires_cuda": False,
        "supported_input_formats": ["image/png", "image/jpeg", "image/webp"],
    },
}


class ModelSelectionManager:
    """Central registry and exclusive execution manager for 3D reconstruction engines."""

    def __init__(self, settings: Settings, gpu_adapter: "GPUInferenceAdapter") -> None:
        self.settings = settings
        self.gpu_adapter = gpu_adapter
        self._lock = threading.Lock()
        self._active_model_id: Optional[str] = None

    @property
    def active_model_id(self) -> Optional[str]:
        return self._active_model_id

    def validate_selection(
        self,
        backend: str,
        backends: Optional[List[str]] = None,
    ) -> str:
        """Enforce that exactly ONE valid reconstruction engine is selected."""
        if backends is not None:
            cleaned = [b.strip() for b in backends if b and b.strip()]
            unique = list(dict.fromkeys(cleaned))
            if len(unique) > 1:
                raise ModelSelectionConflictError(
                    f"Conflicting model selection: {unique}. "
                    "Only ONE primary reconstruction engine may be selected per job; "
                    "TripoSR and Hunyuan3D-2.1 cannot run together."
                )
            if len(unique) == 1:
                if backend and backend.strip() and backend.strip() != unique[0]:
                    raise ModelSelectionConflictError(
                        f"Conflicting model selection: backend='{backend}' vs backends={unique}. "
                        "Select exactly one reconstruction engine."
                    )
                backend = unique[0]
            elif not backend or not backend.strip():
                raise ModelSelectionConflictError("No reconstruction model was selected.")

        raw = (backend or "").strip()
        if not raw:
            raise ModelSelectionConflictError("No reconstruction model was selected.")

        tokens = [t for t in _MULTI_MODEL_SPLIT_RE.split(raw) if t]
        if len(tokens) > 1:
            raise ModelSelectionConflictError(
                f"Conflicting model selection '{raw}': multiple engines cannot be combined in one job. "
                "Select exactly ONE model (either 'triposr', 'hunyuan3d_v21', or 'geometry_repair_only')."
            )

        model_id = tokens[0]
        if model_id not in MODEL_SPECS:
            supported = ", ".join(MODEL_SPECS.keys())
            raise ModelSelectionConflictError(
                f"Unsupported reconstruction model '{model_id}'. Supported models: {supported}."
            )
        return model_id

    def inspect_hardware(self) -> Dict[str, Any]:
        """Detect compute device and CUDA VRAM capacity."""
        hw = detect_compute_device(self.settings.device)
        total_vram_gb = hw.get("vram_total_gb")
        free_vram_gb = None
        if hw.get("cuda_available"):
            try:
                import torch  # type: ignore

                free_bytes, total_bytes = torch.cuda.mem_get_info(0)
                total_vram_gb = round(total_bytes / (1024**3), 2)
                free_vram_gb = round(free_bytes / (1024**3), 2)
            except Exception:
                pass
        hw["total_vram_gb"] = total_vram_gb
        hw["free_vram_gb"] = free_vram_gb
        return hw

    def _resolve_gpu_engine(self, model_id: str) -> str:
        spec = MODEL_SPECS.get(model_id, {})
        return str(spec.get("gpu_engine", model_id))

    def _check_checkpoint(self, model_id: str) -> tuple[bool, str, str]:
        engine = self._resolve_gpu_engine(model_id)
        if engine == "geometry_repair_only":
            return True, "not_required", "CPU fallback does not require neural checkpoints."

        if engine == "triposr":
            try:
                _, ckpt_path = self.gpu_adapter.resolve_triposr_checkpoint()
                return True, "available", f"Local cache: {Path(ckpt_path).name}"
            except Exception as exc:
                return False, "missing", str(exc)

        if engine == "hunyuan3d_v21":
            try:
                from huggingface_hub import snapshot_download  # type: ignore

                snap = snapshot_download(
                    repo_id=self.settings.hunyuan3d_repo,
                    local_files_only=True,
                )
                return True, "available", f"Local cache: {snap}"
            except Exception:
                return (
                    False,
                    "missing",
                    f"Local Hunyuan3D-2.1 checkpoint not found in cache for '{self.settings.hunyuan3d_repo}'.",
                )

        return False, "unknown", f"Unknown model '{model_id}'."

    def inspect_model(
        self,
        model_id: str,
        hw: Optional[Dict[str, Any]] = None,
    ) -> ModelRegistryEntry:
        """Build compatibility and readiness metadata for a single registered model."""
        if model_id not in MODEL_SPECS:
            raise ModelSelectionConflictError(f"Unknown model_id '{model_id}'.")

        spec = MODEL_SPECS[model_id]
        hardware = hw or self.inspect_hardware()
        warnings: List[str] = []

        engine_id = self._resolve_gpu_engine(model_id)
        if engine_id == "geometry_repair_only":
            packages_ok = True
            missing_deps: List[str] = []
        else:
            avail = self.gpu_adapter.check_availability(engine_id)
            packages_ok = bool(avail["packages_available"])
            missing_deps = list(avail["missing_dependencies"])
            if not packages_ok:
                warnings.append(f"Missing dependencies: {', '.join(missing_deps)}")

        ckpt_ok, ckpt_status, ckpt_detail = self._check_checkpoint(model_id)
        if not ckpt_ok:
            warnings.append(ckpt_detail)

        requires_cuda = bool(spec["requires_cuda"])
        req_vram = float(spec["required_vram_gb"])
        total_vram = hardware.get("total_vram_gb")
        cuda_ok = bool(hardware.get("cuda_available"))

        device_ok = True
        if requires_cuda:
            if not cuda_ok and self.settings.device != "cpu":
                device_ok = False
                warnings.append(f"{spec['display_name']} requires a CUDA GPU, but none is active.")
            elif total_vram is not None and total_vram < req_vram:
                device_ok = False
                warnings.append(
                    f"Insufficient CUDA VRAM: requires {req_vram:.1f} GB, detected {total_vram:.2f} GB."
                )

        compatible = packages_ok and ckpt_ok and device_ok
        is_loaded = (
            (engine_id == "triposr" and self.gpu_adapter._triposr_model is not None)
            or (engine_id == "hunyuan3d_v21" and self.gpu_adapter._hunyuan_pipeline is not None)
        )
        if is_loaded:
            init_status = "loaded"
        elif compatible:
            init_status = "uninitialized"
        else:
            init_status = "unavailable"

        return ModelRegistryEntry(
            model_id=model_id,
            display_name=spec["display_name"],
            supported_inference_modes=list(spec["supported_inference_modes"]),
            required_vram_gb=req_vram,
            requires_cuda=requires_cuda,
            checkpoint_available=ckpt_ok,
            checkpoint_status=ckpt_status,
            checkpoint_detail=ckpt_detail,
            packages_available=packages_ok,
            missing_dependencies=missing_deps,
            device_compatible=device_ok,
            supported_input_formats=list(spec["supported_input_formats"]),
            initialization_status=init_status,
            compatible=compatible,
            warnings=warnings,
        )

    def get_registry(self) -> ModelRegistryResponse:
        """Return the full central model registry and current hardware status."""
        hw = self.inspect_hardware()
        entries = [self.inspect_model(mid, hw=hw) for mid in MODEL_SPECS]
        return ModelRegistryResponse(
            active_model_id=self._active_model_id,
            exclusive_mode=True,
            hardware=hw,
            models=entries,
        )

    def validate_before_inference(
        self,
        backend: str,
        backends: Optional[List[str]] = None,
    ) -> str:
        """Pre-flight validation before queuing or running inference. Never falls back silently."""
        model_id = self.validate_selection(backend, backends=backends)
        if model_id == "geometry_repair_only":
            return model_id

        hw = self.inspect_hardware()
        entry = self.inspect_model(model_id, hw=hw)

        if not entry.packages_available:
            missing_str = ", ".join(entry.missing_dependencies)
            raise DependencyUnavailableError(
                f"{entry.display_name} ('{model_id}') cannot start: missing required dependencies ({missing_str})."
            )

        if entry.requires_cuda and not hw.get("cuda_available") and self.settings.device != "cpu":
            raise DependencyUnavailableError(
                f"{entry.display_name} ('{model_id}') requires a CUDA GPU, but CUDA is unavailable on this host."
            )

        total_vram = hw.get("total_vram_gb")
        if total_vram is not None and total_vram < entry.required_vram_gb:
            raise InsufficientVRAMError(
                f"{entry.display_name} ('{model_id}') requires at least {entry.required_vram_gb:.1f} GB CUDA VRAM, "
                f"but detected GPU only has {total_vram:.2f} GB. No fallback model was substituted."
            )

        if not entry.checkpoint_available:
            raise DependencyUnavailableError(entry.checkpoint_detail)

        return model_id

    def release_inactive_models(self, keep_model_id: Optional[str] = None) -> None:
        """Release any loaded GPU model other than `keep_model_id` and free CUDA cache."""
        released: List[str] = []
        if keep_model_id != "triposr" and self.gpu_adapter._triposr_model is not None:
            self.gpu_adapter._triposr_model = None
            self.gpu_adapter._triposr_checkpoint_path = None
            released.append("triposr")
        if keep_model_id != "hunyuan3d_v21" and self.gpu_adapter._hunyuan_pipeline is not None:
            self.gpu_adapter._hunyuan_pipeline = None
            released.append("hunyuan3d_v21")

        if released:
            logger.info("Released inactive GPU model(s) %s before running '%s'.", released, keep_model_id)
            gc.collect()
            try:
                import torch  # type: ignore

                if torch.cuda.is_available():
                    torch.cuda.empty_cache()
                    if hasattr(torch.cuda, "ipc_collect"):
                        torch.cuda.ipc_collect()
            except Exception:
                pass

    def acquire_exclusive_engine(self, model_id: str) -> threading.Lock:
        """Ensure only `model_id`'s GPU engine is active on GPU and return the execution lock."""
        engine_id = self._resolve_gpu_engine(model_id)
        with self._lock:
            self.release_inactive_models(keep_model_id=engine_id)
            self._active_model_id = model_id
        return self._lock
