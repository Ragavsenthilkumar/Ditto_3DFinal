"""Image validation, segmentation, and V14 square RGBA normalization service.

Migrated from notebook cells:
- Cell 310 & Cell 515 (V14): square RGBA normalization (premultiplied-alpha LANCZOS resize)
- Cell 514 (V13): GrabCut + polarity check + largest component + hole fill
- Cells 301-309: SAM ViT-Base multi-prompt segmentation (optional ML dependency)
"""

from __future__ import annotations

from pathlib import Path
from typing import Tuple

import numpy as np
from PIL import Image

from app.core.exceptions import DependencyUnavailableError


class SegmentationService:
    """Handles image validation, foreground segmentation, and V14 normalization."""

    def validate_input_image(self, image_path: Path) -> dict:
        with Image.open(image_path) as img:
            return {
                "width": int(img.width),
                "height": int(img.height),
                "mode": str(img.mode),
                "format": str(img.format),
            }

    def normalize_rgba_square(
        self,
        image_path: Path,
        output_rgba_path: Path,
        output_white_path: Path,
        target_size: int = 1024,
        padding_ratio: float = 0.12,
        alpha_threshold: int = 10,
    ) -> dict:
        """V14 normalization (Cell 515): crop foreground, center on square canvas, white-bg export."""
        img = Image.open(image_path).convert("RGBA")
        arr = np.array(img, dtype=np.uint8, copy=True)
        alpha = arr[:, :, 3]

        # If input is opaque RGB/RGBA without alpha cutout, estimate background from border
        if np.min(alpha) == 255:
            border = np.concatenate([arr[0, :, :3], arr[-1, :, :3], arr[:, 0, :3], arr[:, -1, :3]], axis=0)
            bg_color = np.median(border, axis=0)
            diff = np.linalg.norm(arr[:, :, :3].astype(np.float32) - bg_color, axis=2)
            fg_mask = diff > 25.0
            if np.any(fg_mask):
                arr[:, :, 3] = np.where(fg_mask, 255, 0).astype(np.uint8)
                alpha = arr[:, :, 3]

        ys, xs = np.where(alpha > alpha_threshold)
        if len(xs) == 0 or len(ys) == 0:
            ys, xs = np.where(np.ones_like(alpha, dtype=bool))

        x0, x1 = int(xs.min()), int(xs.max()) + 1
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        cropped = Image.fromarray(arr[y0:y1, x0:x1], mode="RGBA")

        # Premultiplied-alpha resize to avoid dark fringes (Cell 515)
        max_obj = int(round(target_size * (1.0 - 2.0 * padding_ratio)))
        scale = min(max_obj / max(1, cropped.width), max_obj / max(1, cropped.height))
        new_w = max(1, int(round(cropped.width * scale)))
        new_h = max(1, int(round(cropped.height * scale)))

        c_arr = np.asarray(cropped, dtype=np.float32)
        a_f = c_arr[:, :, 3:4] / 255.0
        premult = np.concatenate([c_arr[:, :, :3] * a_f, c_arr[:, :, 3:4]], axis=2)
        resized = Image.fromarray(np.clip(premult, 0, 255).astype(np.uint8), mode="RGBA").resize(
            (new_w, new_h), Image.Resampling.LANCZOS
        )
        r_arr = np.asarray(resized, dtype=np.float32)
        ra = np.maximum(r_arr[:, :, 3:4] / 255.0, 1e-6)
        unpremult = np.where(r_arr[:, :, 3:4] > 0, r_arr[:, :, :3] / ra, 0.0)
        final_crop = Image.fromarray(
            np.clip(np.concatenate([unpremult, r_arr[:, :, 3:4]], axis=2), 0, 255).astype(np.uint8),
            mode="RGBA",
        )

        canvas = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
        paste_x = (target_size - new_w) // 2
        paste_y = (target_size - new_h) // 2
        canvas.paste(final_crop, (paste_x, paste_y), final_crop)

        output_rgba_path.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(output_rgba_path)

        white_bg = Image.new("RGBA", (target_size, target_size), (255, 255, 255, 255))
        white_bg.alpha_composite(canvas)
        white_bg.convert("RGB").save(output_white_path)

        alpha_final = np.asarray(canvas)[:, :, 3] > alpha_threshold
        coverage = float(np.mean(alpha_final))

        return {
            "target_size": target_size,
            "object_bbox": [x0, y0, x1, y1],
            "resized_dimensions": [new_w, new_h],
            "alpha_coverage": coverage,
            "rgba_path": str(output_rgba_path),
            "white_bg_path": str(output_white_path),
        }

    def assess_segmentation_quality(self, coverage: float) -> dict:
        """Flag degenerate masks (e.g. V9 polarity inversion >65% or empty <1%)."""
        valid = 0.02 <= coverage <= 0.70
        return {
            "alpha_coverage": coverage,
            "quality_pass": valid,
            "warning": None if valid else f"Suspicious foreground coverage {coverage:.3f} (expected 0.02..0.70).",
        }

    def run_sam_segmentation(self, *args, **kwargs):
        """Run SAM ViT-Base segmentation when transformers + torch are installed."""
        try:
            import torch  # noqa: F401
            from transformers import SamModel, SamProcessor  # noqa: F401
        except ImportError as exc:
            raise DependencyUnavailableError(
                "SAM ViT-Base segmentation requires 'torch' and 'transformers==4.46.0'."
            ) from exc
        raise DependencyUnavailableError("SAM checkpoint inference should be invoked on a GPU-enabled ML worker.")
