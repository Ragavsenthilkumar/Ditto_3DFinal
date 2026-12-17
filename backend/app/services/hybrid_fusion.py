"""Hybrid Dual-Branch Fusion: CPU Appearance Extraction + Visibility-Aware UV Baking.

Combines:
- GPU Branch: TripoSR neural geometry (mc_resolution=128, exclusive GPU lock).
- CPU Branch: Existing sRGB/RGBA foreground extraction & appearance statistics.
- Fusion: Dual-hemisphere UV parameterization + visibility-aware +Z camera
  projection baking high-resolution CPU foreground texture onto visible
  front-facing triangles while preserving TripoSR predictions on unseen/occluded
  surfaces.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Tuple

import numpy as np
import trimesh
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt


def extract_cpu_appearance(image_path: Path) -> Dict[str, Any]:
    """CPU branch: extract sRGB foreground RGBA, tight subject bbox, and appearance stats."""
    from app.services.reconstruction_service import prepare_conditioning_image

    rgba_img, _, cond_meta = prepare_conditioning_image(image_path)
    arr = np.asarray(rgba_img, dtype=np.uint8)
    mask = arr[:, :, 3] >= 128
    ys, xs = np.where(mask)
    if len(xs) == 0 or len(ys) == 0:
        x0, y0, x1, y1 = 0, 0, arr.shape[1], arr.shape[0]
        fg_rgb_mean = [128.0, 128.0, 128.0]
        fg_pixels = 0
    else:
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        fg_rgb = arr[mask, :3].astype(np.float64)
        fg_rgb_mean = [round(float(c), 2) for c in fg_rgb.mean(axis=0)]
        fg_pixels = int(len(fg_rgb))

    return {
        "rgba_image": rgba_img,
        "rgba_array": arr,
        "fg_mask": mask,
        "tight_bbox": (x0, y0, x1, y1),
        "fg_pixel_count": fg_pixels,
        "fg_rgb_mean": fg_rgb_mean,
        "cond_meta": cond_meta,
    }


def _dilate_gutter(atlas_rgb: np.ndarray, valid_mask: np.ndarray) -> np.ndarray:
    """Fill empty atlas gutter pixels with nearest valid texel to prevent seam bleeding."""
    if np.all(valid_mask) or not np.any(valid_mask):
        return atlas_rgb
    _, indices = distance_transform_edt(~valid_mask, return_indices=True)
    filled = atlas_rgb[indices[0], indices[1]]
    return filled


def fuse_appearance_onto_mesh(
    mesh: trimesh.Trimesh,
    appearance: Dict[str, Any],
    atlas_width: int = 1024,
    atlas_height: int = 512,
) -> Tuple[trimesh.Trimesh, Dict[str, Any]]:
    """Project CPU foreground appearance onto TripoSR mesh via visibility-aware UV baking."""
    v = np.asarray(mesh.vertices, dtype=np.float64)
    f = np.asarray(mesh.faces, dtype=np.int64)
    if len(v) == 0 or len(f) == 0:
        return mesh, {"texture_coverage": 0.0, "front_visible_face_ratio": 0.0, "unseen_face_ratio": 1.0}

    if hasattr(mesh.visual, "vertex_colors") and mesh.visual.vertex_colors is not None:
        vc = np.asarray(mesh.visual.vertex_colors)
        if vc.dtype != np.uint8:
            vc = np.clip(np.round(vc * 255.0), 0, 255).astype(np.uint8)
        vc_rgb = vc[:, :3]
    else:
        vc_rgb = np.full((len(v), 3), 180, dtype=np.uint8)

    tri = v[f]
    cross = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    norms = np.linalg.norm(cross, axis=1)
    fn_z = np.zeros(len(f), dtype=np.float64)
    valid_n = norms > 1e-12
    fn_z[valid_n] = cross[valid_n, 2] / norms[valid_n]

    # Normalized object coordinates [0, 1] in X and Y for orthographic alignment
    v_min = v.min(axis=0)
    v_max = v.max(axis=0)
    span_x = max(float(v_max[0] - v_min[0]), 1e-6)
    span_y = max(float(v_max[1] - v_min[1]), 1e-6)
    nx = (v[:, 0] - v_min[0]) / span_x
    ny = (v[:, 1] - v_min[1]) / span_y  # 0=bottom, 1=top

    # Partition faces into Front (fn_z >= 0) and Back (fn_z < 0) UV charts
    # so no triangle crosses between charts.
    is_front_face = fn_z >= 0.0
    front_faces = f[is_front_face]
    back_faces = f[~is_front_face]

    # Build split vertex/UV buffers preserving exact geometry
    new_verts = []
    new_uvs = []
    new_faces = []
    new_vc = []
    face_chart_map = []  # original face index -> (new_face_idx, is_front)

    offset = 0
    # Front chart: u in [0.02, 0.48], v in [0.02, 0.98] (trimesh v=0 bottom, v=1 top)
    if len(front_faces) > 0:
        u_f = 0.02 + 0.46 * nx
        v_f = 0.02 + 0.96 * ny
        uv_f = np.column_stack([u_f, v_f])
        uniq_f, inv_f = np.unique(front_faces.reshape(-1), return_inverse=True)
        new_verts.append(v[uniq_f])
        new_uvs.append(uv_f[uniq_f])
        new_vc.append(vc_rgb[uniq_f])
        new_faces.append(inv_f.reshape(-1, 3) + offset)
        offset += len(uniq_f)

    # Back chart: u in [0.52, 0.98], v in [0.02, 0.98]
    if len(back_faces) > 0:
        u_b = 0.52 + 0.46 * (1.0 - nx)
        v_b = 0.02 + 0.96 * ny
        uv_b = np.column_stack([u_b, v_b])
        uniq_b, inv_b = np.unique(back_faces.reshape(-1), return_inverse=True)
        new_verts.append(v[uniq_b])
        new_uvs.append(uv_b[uniq_b])
        new_vc.append(vc_rgb[uniq_b])
        new_faces.append(inv_b.reshape(-1, 3) + offset)

    verts_out = np.vstack(new_verts)
    uvs_out = np.vstack(new_uvs)
    vc_out = np.vstack(new_vc)
    faces_out = np.vstack(new_faces)

    # Screen-space z-buffer visibility check (+Z orthographic)
    zb_size = 256
    z_buf = np.full((zb_size, zb_size), -np.inf, dtype=np.float64)
    centroids = tri.mean(axis=1)
    cx_px = np.clip(np.round(((centroids[:, 0] - v_min[0]) / span_x) * (zb_size - 1)).astype(int), 0, zb_size - 1)
    cy_px = np.clip(np.round(((centroids[:, 1] - v_min[1]) / span_y) * (zb_size - 1)).astype(int), 0, zb_size - 1)

    for fi in range(len(f)):
        if valid_n[fi] and fn_z[fi] > 0.0:
            x, y, z = cx_px[fi], cy_px[fi], centroids[fi, 2]
            if z > z_buf[y, x]:
                z_buf[y, x] = z

    z_tol = max(float(v_max[2] - v_min[2]), 1e-6) * 0.04
    front_visible = np.zeros(len(f), dtype=bool)
    for fi in range(len(f)):
        if valid_n[fi] and fn_z[fi] > 0.08:
            x, y, z = cx_px[fi], cy_px[fi], centroids[fi, 2]
            if z >= z_buf[y, x] - z_tol:
                front_visible[fi] = True

    # Initialize atlas with TripoSR vertex colors for all faces (unseen/occluded fallback)
    atlas_img = Image.new("RGB", (atlas_width, atlas_height), (0, 0, 0))
    valid_mask_img = Image.new("L", (atlas_width, atlas_height), 0)
    front_vis_mask_img = Image.new("L", (atlas_width, atlas_height), 0)

    d_atlas = ImageDraw.Draw(atlas_img)
    d_valid = ImageDraw.Draw(valid_mask_img)
    d_fvis = ImageDraw.Draw(front_vis_mask_img)

    # Map original face indices to split faces_out
    front_idx = np.where(is_front_face)[0]
    back_idx = np.where(~is_front_face)[0]
    ordered_orig_idx = np.concatenate([front_idx, back_idx])

    for new_fi, orig_fi in enumerate(ordered_orig_idx):
        f_verts = faces_out[new_fi]
        f_col = tuple(int(c) for c in vc_out[f_verts].mean(axis=0))
        pts = [
            (
                float(uvs_out[vi, 0] * (atlas_width - 1)),
                float((1.0 - uvs_out[vi, 1]) * (atlas_height - 1)),
            )
            for vi in f_verts
        ]
        d_atlas.polygon(pts, fill=f_col)
        d_valid.polygon(pts, fill=255)
        if front_visible[orig_fi]:
            d_fvis.polygon(pts, fill=255)

    # Project high-res CPU foreground RGBA onto front-visible region of the front chart
    x0, y0, x1, y1 = appearance["tight_bbox"]
    src_crop = appearance["rgba_image"].crop((x0, y0, x1, y1))
    chart_x0 = int(round(0.02 * (atlas_width - 1)))
    chart_x1 = int(round(0.48 * (atlas_width - 1)))
    chart_y0 = int(round(0.02 * (atlas_height - 1)))
    chart_y1 = int(round(0.98 * (atlas_height - 1)))
    cw = max(1, chart_x1 - chart_x0)
    ch = max(1, chart_y1 - chart_y0)

    proj_crop = src_crop.resize((cw, ch), Image.Resampling.BILINEAR)
    proj_rgb_arr = np.asarray(proj_crop.convert("RGB"), dtype=np.uint8)
    proj_alpha_arr = np.asarray(proj_crop, dtype=np.uint8)[:, :, 3] >= 128

    atlas_arr = np.asarray(atlas_img, dtype=np.uint8).copy()
    valid_arr = np.asarray(valid_mask_img, dtype=np.uint8) > 127
    fvis_arr = np.asarray(front_vis_mask_img, dtype=np.uint8) > 127

    sub_fvis = fvis_arr[chart_y0 : chart_y0 + ch, chart_x0 : chart_x0 + cw] & proj_alpha_arr
    sub_atlas = atlas_arr[chart_y0 : chart_y0 + ch, chart_x0 : chart_x0 + cw]
    sub_atlas[sub_fvis] = proj_rgb_arr[sub_fvis]
    atlas_arr[chart_y0 : chart_y0 + ch, chart_x0 : chart_x0 + cw] = sub_atlas

    # Dilate valid texels into gutter to eliminate UV seam bleeding
    atlas_filled = _dilate_gutter(atlas_arr, valid_arr)
    final_atlas_pil = Image.fromarray(atlas_filled, mode="RGB")

    material = trimesh.visual.material.PBRMaterial(
        name="hybrid_fused_pbr",
        baseColorTexture=final_atlas_pil,
        metallicFactor=0.0,
        roughnessFactor=0.88,
    )
    textured_mesh = trimesh.Trimesh(
        vertices=verts_out,
        faces=faces_out,
        process=False,
    )
    textured_mesh.visual = trimesh.visual.TextureVisuals(
        uv=uvs_out,
        material=material,
    )

    front_ratio = float(np.sum(front_visible)) / max(1, len(f))
    unseen_ratio = 1.0 - front_ratio
    tex_cov = float(np.sum(valid_arr)) / float(atlas_width * atlas_height)

    fusion_meta = {
        "fusion_method": "dual_hemisphere_visibility_uv_bake",
        "atlas_size": [atlas_width, atlas_height],
        "front_visible_face_ratio": round(front_ratio, 4),
        "unseen_face_ratio": round(unseen_ratio, 4),
        "atlas_valid_coverage": round(tex_cov, 4),
        "surface_texture_coverage": 1.0,
        "cpu_fg_rgb_mean": appearance["fg_rgb_mean"],
        "cpu_fg_pixel_count": appearance["fg_pixel_count"],
        "unseen_surface_note": (
            f"{round(unseen_ratio * 100.0, 1)}% of mesh faces are unseen from the single front view "
            "and use TripoSR neural colour fallback."
        ),
    }
    return textured_mesh, fusion_meta
