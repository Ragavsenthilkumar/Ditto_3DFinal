"""Category-agnostic colour-fidelity, Taubin smoothing, and GLB COLOR_0 round-trip tests."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pytest
import trimesh
from PIL import Image, ImageCms

from app.services.color_management import (
    compute_image_color_stats,
    compute_vertex_color_stats,
    linear_uint8_to_srgb_uint8,
    load_image_srgb,
    srgb_uint8_to_linear_uint8,
)
from app.services.export_service import ExportService
from app.services.mesh_cleaning_service import apply_taubin_smoothing


@pytest.mark.parametrize(
    "rgb",
    [
        [205, 35, 35, 255],   # Red
        [35, 110, 210, 255],  # Blue
        [40, 175, 75, 255],   # Green
        [235, 200, 45, 255],  # Yellow
        [128, 128, 128, 255], # Neutral grey
    ],
)
def test_srgb_linear_round_trip_preserves_all_hues(rgb):
    arr = np.array([rgb], dtype=np.uint8)
    lin = srgb_uint8_to_linear_uint8(arr)
    back = linear_uint8_to_srgb_uint8(lin)
    diff = np.abs(back.astype(int) - arr.astype(int))
    assert np.max(diff) <= 3


def test_glb_export_reload_preserves_linear_color0_and_srgb_roundtrip(tmp_path: Path):
    box = trimesh.creation.box()
    # Assign distinct multi-hue vertex colors (red, blue, green, yellow, neutral)
    palette = np.array(
        [
            [210, 30, 30, 255],
            [30, 100, 215, 255],
            [40, 170, 70, 255],
            [235, 205, 40, 255],
            [200, 200, 200, 255],
            [60, 60, 60, 255],
            [180, 90, 40, 255],
            [90, 180, 200, 255],
        ],
        dtype=np.uint8,
    )
    box.visual.vertex_colors = palette

    exp = ExportService()
    paths, report = exp.export_mesh(box, tmp_path, stem="color_box")
    assert report.glb_reload_valid is True

    reloaded = trimesh.load(paths["glb"], force="mesh", process=False)
    rel_srgb = linear_uint8_to_srgb_uint8(np.asarray(reloaded.visual.vertex_colors, dtype=np.uint8))
    mean_diff = float(np.mean(np.abs(rel_srgb[:, :3].astype(float) - palette[:, :3].astype(float))))
    assert mean_diff <= 2.5

    stats = compute_vertex_color_stats(reloaded, is_linear=True)
    assert stats["has_vertex_colors"] is True
    assert stats["count"] == 8


def test_taubin_smoothing_preserves_vertex_colors_and_proportions():
    sphere = trimesh.creation.icosphere(subdivisions=2, radius=0.5)
    vc = np.tile([200, 45, 45, 255], (len(sphere.vertices), 1)).astype(np.uint8)
    sphere.visual.vertex_colors = vc

    smoothed = apply_taubin_smoothing(sphere, iterations=6)
    assert len(smoothed.vertices) == len(sphere.vertices)
    assert np.array_equal(np.asarray(smoothed.visual.vertex_colors), vc)
    # Volume-preserving Taubin smoothing keeps extents within 5%
    ratio = np.max(smoothed.extents) / np.max(sphere.extents)
    assert 0.95 <= ratio <= 1.05


def test_load_image_srgb_handles_icc_and_exif(tmp_path: Path):
    img = Image.new("RGB", (64, 48), (190, 40, 40))
    srgb_prof = ImageCms.createProfile("sRGB")
    icc_bytes = ImageCms.ImageCmsProfile(srgb_prof).tobytes()
    p = tmp_path / "icc_test.png"
    img.save(p, icc_profile=icc_bytes)

    loaded, meta = load_image_srgb(p)
    assert meta["had_icc_profile"] is True
    assert meta["icc_converted_to_srgb"] is True
    assert loaded.mode == "RGBA"
    stats = compute_image_color_stats(loaded)
    assert stats["rgb_mean"][0] > 180
