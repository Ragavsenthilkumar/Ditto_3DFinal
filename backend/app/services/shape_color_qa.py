"""Category-agnostic projection-based silhouette, pose, and visible-colour QA.

Compares a 3D mesh's front (+Z) orthographic projection against the preprocessed
foreground RGBA image without any object-specific rules or assumptions.
"""

from __future__ import annotations

from pathlib import Path
from typing import Dict

import numpy as np
import trimesh
from PIL import Image, ImageDraw

from app.services.color_management import linear_uint8_to_srgb_uint8


def render_front_projection(
    mesh: trimesh.Trimesh,
    size: int = 256,
    is_linear_color0: bool = False,
) -> tuple[np.ndarray, np.ndarray]:
    """Render orthographic +Z front view returning (rgb_uint8 [H,W,3], mask_bool [H,W])."""
    v = np.asarray(mesh.vertices, dtype=np.float64)
    f = np.asarray(mesh.faces, dtype=np.int64)
    if len(v) == 0 or len(f) == 0:
        return np.zeros((size, size, 3), dtype=np.uint8), np.zeros((size, size), dtype=bool)

    center = (v.min(axis=0) + v.max(axis=0)) * 0.5
    scale = max(float(np.max(v.max(axis=0) - v.min(axis=0))), 1e-6)
    vn = (v - center) / scale

    if (
        isinstance(mesh.visual, trimesh.visual.TextureVisuals)
        and getattr(mesh.visual, "uv", None) is not None
        and getattr(getattr(mesh.visual, "material", None), "baseColorTexture", None) is not None
    ):
        tex = mesh.visual.material.baseColorTexture
        tex_arr = np.asarray(tex.convert("RGB"), dtype=np.uint8)
        th, tw = tex_arr.shape[:2]
        uv = np.asarray(mesh.visual.uv, dtype=np.float64)
        face_uv = uv[f].mean(axis=1)
        px = np.clip(np.round(face_uv[:, 0] * (tw - 1)).astype(int), 0, tw - 1)
        py = np.clip(np.round((1.0 - face_uv[:, 1]) * (th - 1)).astype(int), 0, th - 1)
        face_colors = tex_arr[py, px].astype(np.float64)
    elif hasattr(mesh.visual, "vertex_colors") and mesh.visual.vertex_colors is not None:
        vc = np.asarray(mesh.visual.vertex_colors)
        if vc.dtype != np.uint8:
            vc = np.clip(np.round(vc * 255.0), 0, 255).astype(np.uint8)
        if is_linear_color0:
            vc = linear_uint8_to_srgb_uint8(vc)
        face_colors = vc[f, :3].mean(axis=1)
    else:
        face_colors = np.full((len(f), 3), [200.0, 200.0, 200.0])

    tri = vn[f]
    cross = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    norms = np.linalg.norm(cross, axis=1)
    valid = norms > 1e-12
    fn_z = np.zeros(len(f), dtype=np.float64)
    fn_z[valid] = cross[valid, 2] / norms[valid]

    z_order = np.argsort(tri[:, :, 2].mean(axis=1))
    rgb_img = Image.new("RGB", (size, size), (0, 0, 0))
    mask_img = Image.new("L", (size, size), 0)
    d_rgb = ImageDraw.Draw(rgb_img)
    d_msk = ImageDraw.Draw(mask_img)

    margin = size * 0.12
    proj_scale = size - 2.0 * margin
    cx = size * 0.5
    cy = size * 0.5

    for fi in z_order:
        if not valid[fi] or fn_z[fi] <= 0.0:
            continue
        col = tuple(int(np.clip(c, 0, 255)) for c in face_colors[fi])
        pts = [
            (cx + tri[fi, 0, 0] * proj_scale, cy - tri[fi, 0, 1] * proj_scale),
            (cx + tri[fi, 1, 0] * proj_scale, cy - tri[fi, 1, 1] * proj_scale),
            (cx + tri[fi, 2, 0] * proj_scale, cy - tri[fi, 2, 1] * proj_scale),
        ]
        d_rgb.polygon(pts, fill=col)
        d_msk.polygon(pts, fill=255)

    return np.asarray(rgb_img, dtype=np.uint8), np.asarray(mask_img, dtype=np.uint8) > 127


def _tight_bbox_aspect(mask: np.ndarray) -> tuple[float, tuple[int, int, int, int]]:
    ys, xs = np.where(mask)
    if len(xs) == 0 or len(ys) == 0:
        return 1.0, (0, 0, 0, 0)
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    return float((x1 - x0) / max(1, y1 - y0)), (x0, y0, x1, y1)


def _normalize_mask_to_box(mask: np.ndarray, size: int = 128) -> np.ndarray:
    ys, xs = np.where(mask)
    if len(xs) == 0 or len(ys) == 0:
        return np.zeros((size, size), dtype=bool)
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    crop = Image.fromarray((mask[y0:y1, x0:x1].astype(np.uint8) * 255), mode="L")
    pad = int(size * 0.1)
    max_s = size - 2 * pad
    scale = min(max_s / max(1, crop.width), max_s / max(1, crop.height))
    nw, nh = max(1, int(round(crop.width * scale))), max(1, int(round(crop.height * scale)))
    res = crop.resize((nw, nh), Image.Resampling.NEAREST)
    canvas = Image.new("L", (size, size), 0)
    canvas.paste(res, ((size - nw) // 2, (size - nh) // 2))
    return np.asarray(canvas, dtype=np.uint8) > 127


def _srgb_to_lab(rgb_0_255: np.ndarray) -> np.ndarray:
    """Convert sRGB [0..255] triplet to CIE L*a*b* (D65)."""
    srgb = np.clip(np.asarray(rgb_0_255, dtype=np.float64) / 255.0, 0.0, 1.0)
    lin = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
    M = np.array([
        [0.4124564, 0.3575761, 0.1804375],
        [0.2126729, 0.7151522, 0.0721750],
        [0.0193339, 0.1191920, 0.9503041],
    ])
    xyz = lin @ M.T
    xyz_ref = np.array([0.95047, 1.00000, 1.08883])
    t = xyz / xyz_ref
    f = np.where(t > 0.008856, np.cbrt(t), 7.787 * t + 16.0 / 116.0)
    L = 116.0 * f[1] - 16.0
    a = 500.0 * (f[0] - f[1])
    b = 200.0 * (f[1] - f[2])
    return np.array([L, a, b], dtype=np.float64)


def compute_delta_e_2000(rgb1: np.ndarray, rgb2: np.ndarray) -> float:
    """Compute CIEDE2000 colour difference between two sRGB [0..255] triplets."""
    L1, a1, b1 = _srgb_to_lab(rgb1)
    L2, a2, b2 = _srgb_to_lab(rgb2)

    C1 = np.hypot(a1, b1)
    C2 = np.hypot(a2, b2)
    C_bar = 0.5 * (C1 + C2)
    C_bar7 = C_bar ** 7
    G = 0.5 * (1.0 - np.sqrt(C_bar7 / (C_bar7 + 25.0 ** 7)))

    a1p = (1.0 + G) * a1
    a2p = (1.0 + G) * a2
    C1p = np.hypot(a1p, b1)
    C2p = np.hypot(a2p, b2)

    h1p = np.degrees(np.arctan2(b1, a1p)) % 360.0 if C1p > 1e-12 else 0.0
    h2p = np.degrees(np.arctan2(b2, a2p)) % 360.0 if C2p > 1e-12 else 0.0

    dLp = L2 - L1
    dCp = C2p - C1p

    if C1p * C2p == 0.0:
        dhp = 0.0
    elif abs(h2p - h1p) <= 180.0:
        dhp = h2p - h1p
    elif h2p - h1p > 180.0:
        dhp = (h2p - h1p) - 360.0
    else:
        dhp = (h2p - h1p) + 360.0

    dHp = 2.0 * np.sqrt(C1p * C2p) * np.sin(np.radians(0.5 * dhp))
    L_barp = 0.5 * (L1 + L2)
    C_barp = 0.5 * (C1p + C2p)

    if C1p * C2p == 0.0:
        h_barp = h1p + h2p
    elif abs(h1p - h2p) <= 180.0:
        h_barp = 0.5 * (h1p + h2p)
    elif (h1p + h2p) < 360.0:
        h_barp = 0.5 * (h1p + h2p + 360.0)
    else:
        h_barp = 0.5 * (h1p + h2p - 360.0)

    T = (
        1.0
        - 0.17 * np.cos(np.radians(h_barp - 30.0))
        + 0.24 * np.cos(np.radians(2.0 * h_barp))
        + 0.32 * np.cos(np.radians(3.0 * h_barp + 6.0))
        - 0.20 * np.cos(np.radians(4.0 * h_barp - 63.0))
    )
    d_theta = 30.0 * np.exp(-(((h_barp - 275.0) / 25.0) ** 2))
    C_barp7 = C_barp ** 7
    RC = 2.0 * np.sqrt(C_barp7 / (C_barp7 + 25.0 ** 7))
    SL = 1.0 + (0.015 * ((L_barp - 50.0) ** 2)) / np.sqrt(20.0 + ((L_barp - 50.0) ** 2))
    SC = 1.0 + 0.045 * C_barp
    SH = 1.0 + 0.015 * C_barp * T
    RT = -np.sin(np.radians(2.0 * d_theta)) * RC

    de = np.sqrt(
        (dLp / SL) ** 2
        + (dCp / SC) ** 2
        + (dHp / SH) ** 2
        + RT * (dCp / SC) * (dHp / SH)
    )
    return float(de)


def evaluate_projection_qa(
    mesh: trimesh.Trimesh,
    source_rgba_path: Path,
    is_linear_color0: bool = False,
) -> Dict[str, object]:
    """Compare front (+Z) mesh projection to source foreground image (silhouette, pose, visible colour)."""
    with Image.open(source_rgba_path) as im:
        src_rgba = np.asarray(im.convert("RGBA"), dtype=np.uint8)

    src_mask = src_rgba[:, :, 3] >= 128
    rend_rgb, rend_mask = render_front_projection(mesh, size=256, is_linear_color0=is_linear_color0)

    src_aspect, _ = _tight_bbox_aspect(src_mask)
    rend_aspect, _ = _tight_bbox_aspect(rend_mask)
    aspect_rel_err = abs(rend_aspect - src_aspect) / max(src_aspect, 1e-6)

    m_src_norm = _normalize_mask_to_box(src_mask, size=128)
    m_rnd_norm = _normalize_mask_to_box(rend_mask, size=128)
    inter = float(np.sum(m_src_norm & m_rnd_norm))
    union = float(np.sum(m_src_norm | m_rnd_norm))
    silhouette_iou = inter / union if union > 0 else 0.0

    # Visible-region colour comparison (only foreground pixels)
    src_fg_rgb = src_rgba[src_mask, :3].astype(np.float64)
    rnd_fg_rgb = rend_rgb[rend_mask].astype(np.float64) if np.any(rend_mask) else np.zeros((1, 3))
    src_mean = src_fg_rgb.mean(axis=0) if len(src_fg_rgb) else np.zeros(3)
    rnd_mean = rnd_fg_rgb.mean(axis=0) if len(rnd_fg_rgb) else np.zeros(3)
    channel_abs_diff = np.abs(rnd_mean - src_mean)
    mean_rgb_drift = float(np.mean(channel_abs_diff))
    delta_e_2000 = compute_delta_e_2000(src_mean, rnd_mean)

    silhouette_pass = silhouette_iou >= 0.50
    pose_pass = aspect_rel_err <= 0.40
    colour_pass = mean_rgb_drift <= 45.0

    return {
        "source_aspect_ratio": round(src_aspect, 4),
        "rendered_front_aspect_ratio": round(rend_aspect, 4),
        "aspect_relative_error": round(aspect_rel_err, 4),
        "silhouette_iou": round(silhouette_iou, 4),
        "source_fg_rgb_mean": [round(float(x), 2) for x in src_mean],
        "rendered_front_rgb_mean": [round(float(x), 2) for x in rnd_mean],
        "channel_abs_diff": [round(float(x), 2) for x in channel_abs_diff],
        "mean_rgb_drift": round(mean_rgb_drift, 2),
        "delta_e_2000": round(delta_e_2000, 2),
        "silhouette_quality": "PASS" if silhouette_pass else "FAIL",
        "pose_and_orientation": "PASS" if pose_pass else "FAIL",
        "colour_fidelity": "PASS" if colour_pass else "FAIL",
    }
