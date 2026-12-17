"""Common, category-agnostic colour management and validation utilities for ISAII.

Handles:
1. EXIF orientation normalization and ICC-to-sRGB colour profile conversion.
2. Exact IEC 61966-2-1 sRGB <-> Linear RGB conversions (preventing glTF 2.0 double-gamma).
3. Image and mesh vertex-colour statistical diagnostics for regression testing.
"""

from __future__ import annotations

import io
from pathlib import Path
from typing import Dict

import numpy as np
import trimesh
from PIL import Image, ImageCms, ImageOps


def load_image_srgb(image_path: Path) -> tuple[Image.Image, dict]:
    """Load an image with EXIF transpose and ICC-profile conversion to standard sRGB."""
    p = Path(image_path)
    with Image.open(p) as raw:
        icc_bytes = raw.info.get("icc_profile")
        exif_transposed = ImageOps.exif_transpose(raw)
        orig_mode = exif_transposed.mode
        icc_converted = False

        if icc_bytes:
            try:
                src_profile = ImageCms.ImageCmsProfile(io.BytesIO(icc_bytes))
                dst_profile = ImageCms.createProfile("sRGB")
                if exif_transposed.mode == "RGBA":
                    rgb_part = exif_transposed.convert("RGB")
                    rgb_srgb = ImageCms.profileToProfile(rgb_part, src_profile, dst_profile, outputMode="RGB")
                    r, g, b = rgb_srgb.split()
                    a = exif_transposed.split()[3]
                    out_img = Image.merge("RGBA", (r, g, b, a))
                else:
                    rgb_part = exif_transposed.convert("RGB")
                    rgb_srgb = ImageCms.profileToProfile(rgb_part, src_profile, dst_profile, outputMode="RGB")
                    out_img = rgb_srgb.convert("RGBA")
                icc_converted = True
            except Exception:
                out_img = exif_transposed.convert("RGBA")
        else:
            out_img = exif_transposed.convert("RGBA")

    meta = {
        "original_mode": orig_mode,
        "had_icc_profile": bool(icc_bytes),
        "icc_converted_to_srgb": icc_converted,
        "width": int(out_img.width),
        "height": int(out_img.height),
    }
    return out_img, meta


def srgb_to_linear(c: np.ndarray) -> np.ndarray:
    """Convert sRGB float [0, 1] to linear RGB float [0, 1] (IEC 61966-2-1)."""
    c = np.clip(np.asarray(c, dtype=np.float64), 0.0, 1.0)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(c: np.ndarray) -> np.ndarray:
    """Convert linear RGB float [0, 1] to sRGB float [0, 1] (IEC 61966-2-1)."""
    c = np.clip(np.asarray(c, dtype=np.float64), 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * (c ** (1.0 / 2.4)) - 0.055)


def srgb_uint8_to_linear_uint8(vc: np.ndarray) -> np.ndarray:
    """Convert sRGB uint8 RGBA (N, 4) to glTF 2.0 linear uint8 RGBA (N, 4), preserving alpha."""
    arr = np.asarray(vc, dtype=np.uint8)
    out = arr.copy()
    rgb_lin = srgb_to_linear(arr[:, :3].astype(np.float64) / 255.0)
    out[:, :3] = np.clip(np.round(rgb_lin * 255.0), 0, 255).astype(np.uint8)
    return out


def linear_uint8_to_srgb_uint8(vc: np.ndarray) -> np.ndarray:
    """Convert glTF 2.0 linear uint8 RGBA (N, 4) back to sRGB uint8 RGBA (N, 4), preserving alpha."""
    arr = np.asarray(vc, dtype=np.uint8)
    out = arr.copy()
    rgb_srgb = linear_to_srgb(arr[:, :3].astype(np.float64) / 255.0)
    out[:, :3] = np.clip(np.round(rgb_srgb * 255.0), 0, 255).astype(np.uint8)
    return out


def compute_image_color_stats(rgba_image: Image.Image) -> Dict[str, object]:
    """Compute foreground RGB channel statistics (mean, std) on alpha > 16 pixels."""
    arr = np.asarray(rgba_image.convert("RGBA"), dtype=np.uint8)
    fg = arr[:, :, 3] > 16
    pixels = arr[fg, :3].astype(np.float64) if np.any(fg) else arr[:, :, :3].reshape(-1, 3).astype(np.float64)
    return {
        "pixel_count": int(len(pixels)),
        "rgb_mean": [round(float(x), 2) for x in pixels.mean(axis=0)],
        "rgb_std": [round(float(x), 2) for x in pixels.std(axis=0)],
    }


def compute_vertex_color_stats(mesh: trimesh.Trimesh, is_linear: bool = False) -> Dict[str, object]:
    """Compute vertex-colour diagnostics in sRGB [0, 255] space."""
    has_vc = hasattr(mesh.visual, "vertex_colors") and mesh.visual.vertex_colors is not None
    if not has_vc or len(mesh.visual.vertex_colors) == 0:
        return {"has_vertex_colors": False}

    vc = np.asarray(mesh.visual.vertex_colors)
    if vc.dtype != np.uint8:
        vc = np.clip(np.round(vc * 255.0), 0, 255).astype(np.uint8)
    if is_linear:
        vc = linear_uint8_to_srgb_uint8(vc)

    rgb = vc[:, :3].astype(np.float64)
    return {
        "has_vertex_colors": True,
        "count": int(len(vc)),
        "rgb_mean_srgb": [round(float(x), 2) for x in rgb.mean(axis=0)],
        "rgb_std_srgb": [round(float(x), 2) for x in rgb.std(axis=0)],
        "rgb_min_srgb": [int(x) for x in rgb.min(axis=0)],
        "rgb_max_srgb": [int(x) for x in rgb.max(axis=0)],
    }
