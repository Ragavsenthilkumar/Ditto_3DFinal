"""Unit tests for boundaries, normals, triangle quality, components, and surface distance."""

import numpy as np
import pytest
import trimesh

from app.geometry.boundaries import (
    analyze_boundary_topology,
    expand_face_patch,
    order_boundary_loop,
)
from app.geometry.components import extract_largest_component
from app.geometry.normals import (
    calculate_face_normals,
    compare_face_normals,
    compute_dihedral_angles,
)
from app.geometry.surface_distance import (
    compute_bounding_box_deviation,
    compute_surface_distance_metrics,
)
from app.geometry.triangle_quality import (
    compute_min_interior_angles,
    compute_triangle_quality,
    summarize_triangle_quality,
)


def test_equilateral_triangle_quality():
    v = np.array([[0.0, 0.0, 0.0], [1.0, 0.0, 0.0], [0.5, np.sqrt(3.0) / 2.0, 0.0]])
    f = np.array([[0, 1, 2]], dtype=np.int64)
    q = compute_triangle_quality(v, f)
    assert q[0] == pytest.approx(1.0, abs=1e-6)
    min_ang = compute_min_interior_angles(v, f)
    assert min_ang[0] == pytest.approx(60.0, abs=1e-5)
    summary = summarize_triangle_quality(v, f)
    assert summary["below_005"] == 0


def test_boundary_loop_ordering_and_patch_expansion():
    sphere = trimesh.creation.icosphere(subdivisions=2, radius=1.0)
    # Remove one face to create a closed 3-edge boundary loop
    kept_faces = sphere.faces[1:]
    open_mesh = trimesh.Trimesh(vertices=sphere.vertices.copy(), faces=kept_faces, process=False)

    b_info = analyze_boundary_topology(open_mesh.faces, len(open_mesh.vertices))
    assert b_info["boundary_edges"] == 3
    assert b_info["closed_loops"] == 1
    assert b_info["all_closed_loops"] is True

    # Ring expansion on full sphere
    seed = np.zeros(len(sphere.faces), dtype=bool)
    seed[0] = True
    ring1 = expand_face_patch(sphere, seed, rings=1)
    assert int(np.sum(ring1)) > 1
    assert order_boundary_loop(np.array([[0, 1], [1, 2], [2, 0]])) == [0, 1, 2]


def test_normal_calculation_and_inversion_detection():
    box = trimesh.creation.box()
    normals, valid, areas = calculate_face_normals(box.vertices, box.faces)
    assert normals.shape == (12, 3)
    assert bool(np.all(valid)) is True
    assert float(np.sum(areas)) == pytest.approx(6.0, abs=1e-6)

    # Identical mesh has 0 deg normal deviation
    cmp_same = compare_face_normals(box.vertices, box.vertices, box.faces)
    assert cmp_same["mean_deg"] == pytest.approx(0.0, abs=1e-6)
    assert cmp_same["above_90_deg"] == 0

    dihedral = compute_dihedral_angles(box)
    assert dihedral["max_deg"] == pytest.approx(90.0, abs=1e-4)


def test_largest_component_extraction():
    b1 = trimesh.creation.icosphere(subdivisions=2, radius=1.0)
    b2 = trimesh.creation.box()
    b2.apply_translation([5.0, 0.0, 0.0])
    combined = trimesh.util.concatenate([b1, b2])
    largest, info = extract_largest_component(combined)
    assert info["total_components"] == 2
    assert len(largest.faces) == len(b1.faces)


def test_surface_distance_and_bbox_deviation():
    s1 = trimesh.creation.icosphere(subdivisions=2, radius=1.0)
    s2 = trimesh.creation.icosphere(subdivisions=2, radius=1.0)
    dist = compute_surface_distance_metrics(s1, s2, sample_count=600)
    assert dist["symmetric_chamfer_distance"] < 0.01
    assert dist["point_to_surface_mean"] < 0.02

    bbox = compute_bounding_box_deviation(s1, s2)
    assert bbox["bounding_box_deviation"] == pytest.approx(0.0, abs=1e-6)
