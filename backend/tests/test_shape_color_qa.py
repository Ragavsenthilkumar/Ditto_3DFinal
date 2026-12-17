"""Unit tests for category-agnostic projection QA and failure gating (Phase 7)."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import trimesh
from PIL import Image

from app.core.schemas import OverallValidationStatus
from app.services.geometry_validation_service import GeometryValidationService
from app.services.shape_color_qa import evaluate_projection_qa


def _make_colored_box(extents: tuple[float, float, float], rgb: tuple[int, int, int]) -> trimesh.Trimesh:
    mesh = trimesh.creation.box(extents=extents)
    rgba = np.zeros((len(mesh.vertices), 4), dtype=np.uint8)
    rgba[:, 0] = rgb[0]
    rgba[:, 1] = rgb[1]
    rgba[:, 2] = rgb[2]
    rgba[:, 3] = 255
    mesh.visual.vertex_colors = rgba
    return mesh


def _write_rgba_rect(path: Path, width: int, height: int, rgb: tuple[int, int, int]) -> None:
    canvas = np.zeros((256, 256, 4), dtype=np.uint8)
    x0 = (256 - width) // 2
    y0 = (256 - height) // 2
    canvas[y0 : y0 + height, x0 : x0 + width, 0] = rgb[0]
    canvas[y0 : y0 + height, x0 : x0 + width, 1] = rgb[1]
    canvas[y0 : y0 + height, x0 : x0 + width, 2] = rgb[2]
    canvas[y0 : y0 + height, x0 : x0 + width, 3] = 255
    Image.fromarray(canvas, mode="RGBA").save(path)


def test_projection_qa_passes_for_matching_shape_and_color(tmp_path: Path) -> None:
    mesh = _make_colored_box((1.0, 1.0, 1.0), (200, 35, 35))
    rgba_path = tmp_path / "red_square.png"
    _write_rgba_rect(rgba_path, 160, 160, (200, 35, 35))

    qa = evaluate_projection_qa(mesh, rgba_path)
    assert qa["silhouette_quality"] == "PASS"
    assert qa["pose_and_orientation"] == "PASS"
    assert qa["colour_fidelity"] == "PASS"
    assert qa["silhouette_iou"] > 0.85
    assert qa["mean_rgb_drift"] < 5.0


def test_validation_fails_on_pose_or_silhouette_mismatch(tmp_path: Path) -> None:
    # Tall thin mesh compared against a wide flat RGBA silhouette -> pose/silhouette FAIL
    mesh = _make_colored_box((0.4, 2.0, 0.4), (200, 35, 35))
    rgba_path = tmp_path / "wide_red.png"
    _write_rgba_rect(rgba_path, 200, 40, (200, 35, 35))

    report = GeometryValidationService().validate(
        mesh=mesh,
        candidate_id="test-pose-fail",
        source_version="unit-test",
        source_rgba_path=rgba_path,
    )
    assert report.quality_dimensions["pose_and_orientation"] == "FAIL"
    assert report.overall_status == OverallValidationStatus.FAIL


def test_validation_fails_on_severe_color_drift(tmp_path: Path) -> None:
    # Neutral grey mesh compared against bright red foreground -> colour_fidelity FAIL
    mesh = _make_colored_box((1.0, 1.0, 1.0), (128, 128, 128))
    rgba_path = tmp_path / "red_square.png"
    _write_rgba_rect(rgba_path, 160, 160, (220, 20, 20))

    report = GeometryValidationService().validate(
        mesh=mesh,
        candidate_id="test-color-fail",
        source_version="unit-test",
        source_rgba_path=rgba_path,
    )
    assert report.quality_dimensions["colour_fidelity"] == "FAIL"
    assert report.overall_status == OverallValidationStatus.FAIL
