"""3D Reconstruction service dispatching neural GPU inference or limited CPU silhouette fallback."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Optional

import numpy as np
import trimesh
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

from app.config import Settings, detect_compute_device
from app.core.exceptions import MeshValidationError
from app.ml.gpu_inference_adapter import GPUInferenceAdapter
from app.ml.model_manager import ModelSelectionManager
from app.services.hybrid_fusion import extract_cpu_appearance, fuse_appearance_onto_mesh


def compute_file_sha256(path: Path) -> str:
    """Compute SHA-256 hex digest of a file for conditioning traceability."""
    import hashlib

    h = hashlib.sha256()
    with Path(path).open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def prepare_conditioning_image(image_path: Path) -> tuple[Image.Image, np.ndarray, dict]:
    """Load, validate, and convert an uploaded image into a verified RGB/RGBA conditioning tensor."""
    p = Path(image_path)
    if not p.exists() or not p.is_file():
        raise MeshValidationError(f"Conditioning image missing on disk: {p}")

    sha256 = compute_file_sha256(p)
    file_size = int(p.stat().st_size)

    with Image.open(p) as raw_img:
        rgba = raw_img.convert("RGBA")
        rgb = rgba.convert("RGB")
        w, h = rgb.size

    rgb_arr = np.asarray(rgb, dtype=np.float32) / 255.0
    tensor_nchw = np.transpose(rgb_arr, (2, 0, 1))[None, ...]

    meta = {
        "filename": p.name,
        "path": str(p.resolve()),
        "file_size": file_size,
        "sha256": sha256,
        "image_dimensions": [int(w), int(h)],
        "tensor_shape": list(tensor_nchw.shape),
        "tensor_mean_rgb": [float(x) for x in rgb_arr.mean(axis=(0, 1))],
    }
    return rgba, tensor_nchw, meta


def _extract_foreground_mask(rgba: Image.Image) -> np.ndarray:
    """Extract foreground boolean mask from alpha channel or border-color difference."""
    arr = np.asarray(rgba, dtype=np.uint8)
    alpha = arr[:, :, 3]
    if np.min(alpha) < 250:
        mask = alpha > 16
    else:
        rgb = arr[:, :, :3].astype(np.float32)
        border = np.concatenate([rgb[0, :], rgb[-1, :], rgb[:, 0], rgb[:, -1]], axis=0)
        bg = np.median(border, axis=0)
        diff = np.linalg.norm(rgb - bg, axis=2)
        mask = diff > 22.0
    return mask


def reconstruct_from_silhouette_cpu(
    rgba_image: Image.Image,
    cond_meta: dict,
    grid_size: int = 72,
) -> tuple[trimesh.Trimesh, dict]:
    """LIMITED CPU SILHOUETTE FALLBACK (NOT neural 3D reconstruction).

    Generates a symmetric watertight silhouette-medial-axis mesh from the uploaded image
    when a CUDA GPU / neural model is unavailable and the user explicitly selects CPU fallback.
    """
    full_mask = _extract_foreground_mask(rgba_image)
    if not np.any(full_mask):
        raise MeshValidationError(
            "Uploaded image contains no detectable foreground object after background isolation."
        )

    ys, xs = np.where(full_mask)
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    crop_rgba = rgba_image.crop((x0, y0, x1, y1))

    cw, ch = crop_rgba.size
    aspect = cw / max(1, ch)
    if cw >= ch:
        gw = grid_size
        gh = max(16, int(round(grid_size / aspect)))
    else:
        gh = grid_size
        gw = max(16, int(round(grid_size * aspect)))

    resized_rgba = crop_rgba.resize((gw, gh), Image.Resampling.BILINEAR)
    r_arr = np.asarray(resized_rgba, dtype=np.uint8)
    mask = _extract_foreground_mask(resized_rgba)
    if int(np.sum(mask)) < 4:
        mask = r_arr[:, :, 3] > 0

    padded = np.pad(mask, 1, mode="constant", constant_values=False)
    dist = distance_transform_edt(padded)[1:-1, 1:-1]
    dist = gaussian_filter(dist, sigma=0.8) * mask

    max_dist = float(np.max(dist))
    if max_dist <= 1e-6:
        raise MeshValidationError("Foreground silhouette collapsed during distance transform.")

    norm_d = dist / max_dist
    half_thickness = 0.24 * np.sqrt(np.clip(norm_d, 0.0, 1.0))

    scale_denom = float(max(gw, gh))
    xs_lin = (np.arange(gw, dtype=np.float64) - (gw - 1) / 2.0) / scale_denom * 1.6
    ys_lin = ((gh - 1) / 2.0 - np.arange(gh, dtype=np.float64)) / scale_denom * 1.6
    grid_x, grid_y = np.meshgrid(xs_lin, ys_lin)

    front_idx = np.full((gh, gw), -1, dtype=np.int64)
    back_idx = np.full((gh, gw), -1, dtype=np.int64)

    vertices: list[list[float]] = []
    colors: list[list[int]] = []

    for r in range(gh):
        for c in range(gw):
            if not mask[r, c]:
                continue
            z = float(half_thickness[r, c])
            rgb = [int(r_arr[r, c, 0]), int(r_arr[r, c, 1]), int(r_arr[r, c, 2]), 255]
            front_idx[r, c] = len(vertices)
            vertices.append([float(grid_x[r, c]), float(grid_y[r, c]), z])
            colors.append(rgb)

            back_idx[r, c] = len(vertices)
            vertices.append([float(grid_x[r, c]), float(grid_y[r, c]), -z])
            colors.append(rgb)

    faces: list[list[int]] = []
    for r in range(gh - 1):
        for c in range(gw - 1):
            f00 = front_idx[r, c]
            f10 = front_idx[r + 1, c]
            f01 = front_idx[r, c + 1]
            f11 = front_idx[r + 1, c + 1]
            if f00 >= 0 and f10 >= 0 and f01 >= 0 and f11 >= 0:
                faces.append([f00, f10, f11])
                faces.append([f00, f11, f01])

                b00 = back_idx[r, c]
                b10 = back_idx[r + 1, c]
                b01 = back_idx[r, c + 1]
                b11 = back_idx[r + 1, c + 1]
                faces.append([b00, b11, b10])
                faces.append([b00, b01, b11])

    active_quad = (
        (front_idx[:-1, :-1] >= 0)
        & (front_idx[1:, :-1] >= 0)
        & (front_idx[:-1, 1:] >= 0)
        & (front_idx[1:, 1:] >= 0)
    )
    if not np.any(active_quad):
        raise MeshValidationError("Insufficient foreground area to construct 3D quad surface.")

    from collections import Counter

    front_tris = []
    for r in range(gh - 1):
        for c in range(gw - 1):
            if active_quad[r, c]:
                f00, f10, f01, f11 = front_idx[r, c], front_idx[r + 1, c], front_idx[r, c + 1], front_idx[r + 1, c + 1]
                front_tris.append((int(f00), int(f10), int(f11)))
                front_tris.append((int(f00), int(f11), int(f01)))

    directed_counts = Counter()
    for a, b, c_v in front_tris:
        directed_counts[(a, b)] += 1
        directed_counts[(b, c_v)] += 1
        directed_counts[(c_v, a)] += 1

    front_to_back = {}
    for r in range(gh):
        for c in range(gw):
            if front_idx[r, c] >= 0:
                front_to_back[int(front_idx[r, c])] = int(back_idx[r, c])

    for (u, v), cnt in directed_counts.items():
        if cnt == 1 and directed_counts.get((v, u), 0) == 0:
            bu = front_to_back[u]
            bv = front_to_back[v]
            faces.append([v, u, bu])
            faces.append([v, bu, bv])

    v_arr = np.asarray(vertices, dtype=np.float64)
    f_arr = np.asarray(faces, dtype=np.int64)
    c_arr = np.asarray(colors, dtype=np.uint8)

    mesh = trimesh.Trimesh(vertices=v_arr, faces=f_arr, vertex_colors=c_arr, process=False)
    mesh.remove_unreferenced_vertices()
    mesh.fix_normals()

    info = {
        "mode": "cpu_silhouette_fallback",
        "reconstruction_tier": "limited_cpu_silhouette_fallback",
        "is_neural_reconstruction": False,
        "inference_device": "cpu",
        "input_sha256": cond_meta["sha256"],
        "input_filename": cond_meta["filename"],
        "crop_size": [int(cw), int(ch)],
        "grid_size": [int(gw), int(gh)],
        "foreground_coverage": float(np.mean(full_mask)),
        "note": (
            "LIMITED CPU SILHOUETTE FALLBACK (not neural 3D reconstruction). "
            "Use TripoSR or Hunyuan3D-2.1 on a CUDA GPU for full 3D neural synthesis."
        ),
    }
    return mesh, info


class ReconstructionService:
    """Primary neural 3D reconstruction dispatcher with explicit limited CPU silhouette fallback."""

    def __init__(
        self,
        settings: Settings,
        gpu_adapter: Optional[GPUInferenceAdapter] = None,
        model_manager: Optional[ModelSelectionManager] = None,
    ) -> None:
        self.settings = settings
        self.gpu_adapter = gpu_adapter or GPUInferenceAdapter(settings)
        self.model_manager = model_manager or ModelSelectionManager(settings, self.gpu_adapter)

    def get_hardware_status(self) -> dict:
        return self.model_manager.inspect_hardware()

    def run_inference(
        self,
        input_image_path: Optional[Path],
        backend: str = "hunyuan3d_v21",
        source_mesh_path: Optional[Path] = None,
        job_id: str = "manual",
    ) -> tuple[trimesh.Trimesh, dict]:
        """Run neural 3D inference (primary) or explicit limited CPU fallback. Never substitutes demo meshes."""
        selected_backend = self.model_manager.validate_selection(backend)

        if source_mesh_path is not None and Path(source_mesh_path).exists():
            mesh = trimesh.load(source_mesh_path, force="mesh", process=False)
            return mesh, {
                "mode": "source_mesh_passthrough",
                "is_neural_reconstruction": False,
                "inference_device": "cpu",
            }

        if input_image_path is None or not Path(input_image_path).exists():
            raise MeshValidationError(
                "No input image was provided for 3D reconstruction. "
                "Upload an image first; sample/default meshes are never substituted."
            )

        selected_backend = self.model_manager.validate_before_inference(selected_backend)
        rgba_img, _, cond_meta = prepare_conditioning_image(input_image_path)

        if selected_backend == "hybrid":
            engine_lock = self.model_manager.acquire_exclusive_engine("hybrid")
            # Bounded 1-worker CPU thread for appearance extraction alongside exclusive TripoSR GPU lock
            with ThreadPoolExecutor(max_workers=1, thread_name_prefix="isaii_cpu_app") as pool:
                cpu_future = pool.submit(extract_cpu_appearance, input_image_path)
                with engine_lock:
                    triposr_mesh, triposr_meta = self.gpu_adapter.run(
                        backend="triposr",
                        image_path=input_image_path,
                        cond_meta=cond_meta,
                        job_id=job_id,
                    )
                appearance = cpu_future.result()

            fused_mesh, fusion_meta = fuse_appearance_onto_mesh(triposr_mesh, appearance)
            hybrid_meta = {
                **triposr_meta,
                **fusion_meta,
                "mode": "hybrid_triposr_cpu_texture",
                "gpu_engine": "triposr",
                "cpu_branch": "extract_cpu_appearance",
                "is_neural_reconstruction": True,
                "is_hybrid_fusion": True,
            }
            return fused_mesh, hybrid_meta

        if selected_backend in ("hunyuan3d_v21", "triposr"):
            engine_lock = self.model_manager.acquire_exclusive_engine(selected_backend)
            with engine_lock:
                return self.gpu_adapter.run(
                    backend=selected_backend,
                    image_path=input_image_path,
                    cond_meta=cond_meta,
                    job_id=job_id,
                )

        if selected_backend == "geometry_repair_only":
            self.model_manager.acquire_exclusive_engine(selected_backend)
            return reconstruct_from_silhouette_cpu(rgba_img, cond_meta)

        raise MeshValidationError(f"Unsupported reconstruction backend: '{selected_backend}'.")
