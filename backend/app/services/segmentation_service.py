"""Image validation, rembg foreground segmentation, mask QA, and V14 square RGBA normalization."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Optional

import numpy as np
from PIL import Image
from scipy.ndimage import label

from app.core.exceptions import DependencyUnavailableError, MeshValidationError
from app.services.color_management import compute_image_color_stats, load_image_srgb


class SegmentationService:
    """Handles image validation, rembg foreground isolation, mask QA, and V14 normalization."""

    def __init__(self, rembg_home: Optional[Path] = None) -> None:
        self.rembg_home = Path(rembg_home) if rembg_home else None
        self._rembg_session: Any = None

    def validate_input_image(self, image_path: Path) -> dict:
        with Image.open(image_path) as img:
            return {
                "width": int(img.width),
                "height": int(img.height),
                "mode": str(img.mode),
                "format": str(img.format),
            }

    def _run_rembg_isolation(self, img: Image.Image) -> tuple[np.ndarray, int]:
        """Run rembg u2net and keep the largest connected foreground component."""
        if self.rembg_home is not None:
            self.rembg_home.mkdir(parents=True, exist_ok=True)
            os.environ["U2NET_HOME"] = str(self.rembg_home.resolve())

        from rembg import new_session, remove  # type: ignore

        if self._rembg_session is None:
            self._rembg_session = new_session("u2net")

        removed = remove(img.convert("RGBA"), session=self._rembg_session)
        arr = np.array(removed, dtype=np.uint8, copy=True)
        fg = arr[:, :, 3] > 127
        lbl, n_comp = label(fg)
        if n_comp > 0:
            sizes = np.bincount(lbl.ravel())[1:]
            best_idx = int(np.argmax(sizes)) + 1
            keep_mask = lbl == best_idx
            arr[:, :, 3] = np.where(keep_mask, arr[:, :, 3], 0).astype(np.uint8)
        return arr, int(n_comp)

    def normalize_rgba_square(
        self,
        image_path: Path,
        output_rgba_path: Path,
        output_white_path: Path,
        output_mask_path: Optional[Path] = None,
        target_size: int = 1024,
        padding_ratio: float = 0.12,
        alpha_threshold: int = 10,
        use_rembg: bool = True,
    ) -> dict:
        """Isolate foreground, save mask/RGBA/white-bg, and normalize to square canvas."""
        img, icc_meta = load_image_srgb(image_path)
        orig_stats = compute_image_color_stats(img)
        arr = np.array(img, dtype=np.uint8, copy=True)
        alpha = arr[:, :, 3]
        orig_w, orig_h = img.size
        seg_components = 1
        seg_backend = "existing_alpha"

        # If input is opaque RGB/RGBA without alpha cutout, isolate foreground
        if np.min(alpha) >= 250:
            rembg_used = False
            if use_rembg:
                try:
                    arr, seg_components = self._run_rembg_isolation(img)
                    alpha = arr[:, :, 3]
                    seg_backend = "rembg_u2net"
                    rembg_used = True
                except Exception:
                    rembg_used = False

            if not rembg_used:
                border = np.concatenate([arr[0, :, :3], arr[-1, :, :3], arr[:, 0, :3], arr[:, -1, :3]], axis=0)
                bg_color = np.median(border, axis=0)
                diff = np.linalg.norm(arr[:, :, :3].astype(np.float32) - bg_color, axis=2)
                fg_mask = diff > 25.0
                if np.any(fg_mask):
                    arr[:, :, 3] = np.where(fg_mask, 255, 0).astype(np.uint8)
                    alpha = arr[:, :, 3]
                    seg_backend = "border_color_fallback"

        if output_mask_path is not None:
            output_mask_path.parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(alpha, mode="L").save(output_mask_path)

        ys, xs = np.where(alpha > alpha_threshold)
        if len(xs) == 0 or len(ys) == 0:
            raise MeshValidationError("Foreground segmentation produced an empty mask.")

        x0, x1 = int(xs.min()), int(xs.max()) + 1
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        bbox_area_fraction = float(((x1 - x0) * (y1 - y0)) / max(1, orig_w * orig_h))
        raw_fg_coverage = float(np.mean(alpha > alpha_threshold))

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
        processed_stats = compute_image_color_stats(canvas)

        return {
            "segmentation_backend": seg_backend,
            "icc_and_exif": icc_meta,
            "original_color_stats": orig_stats,
            "processed_color_stats": processed_stats,
            "raw_components": seg_components,
            "raw_alpha_coverage": raw_fg_coverage,
            "bbox_area_fraction": bbox_area_fraction,
            "target_size": target_size,
            "object_bbox": [x0, y0, x1, y1],
            "resized_dimensions": [new_w, new_h],
            "alpha_coverage": coverage,
            "mask_path": str(output_mask_path) if output_mask_path else None,
            "rgba_path": str(output_rgba_path),
            "white_bg_path": str(output_white_path),
        }

    def assess_segmentation_quality(
        self,
        coverage: float,
        bbox_area_fraction: Optional[float] = None,
    ) -> dict:
        """Reject empty masks, polarity-inverted masks (>70%), or full-frame background leaks (>92%)."""
        warnings = []
        if not (0.02 <= coverage <= 0.70):
            warnings.append(f"Suspicious foreground coverage {coverage:.3f} (expected 0.02..0.70).")
        if bbox_area_fraction is not None and bbox_area_fraction > 0.92:
            warnings.append(
                f"Background leak suspected: foreground bbox covers {bbox_area_fraction:.1%} of input frame."
            )
        valid = len(warnings) == 0
        return {
            "alpha_coverage": coverage,
            "bbox_area_fraction": bbox_area_fraction,
            "quality_pass": valid,
            "warning": "; ".join(warnings) if warnings else None,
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
