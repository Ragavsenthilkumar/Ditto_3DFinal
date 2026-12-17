"""Unit tests for topology analysis, edge incidence, and V16.52 BFS winding repair."""

import numpy as np
import pytest
import trimesh

from app.geometry.topology import (
    analyze_topology,
    compute_edge_incidence,
    repair_winding_controlled,
    solve_winding_parity,
)


def test_watertight_box_topology():
    box = trimesh.creation.box()
    topo = analyze_topology(box)
    assert topo["vertex_count"] == 8
    assert topo["face_count"] == 12
    assert topo["is_watertight"] is True
    assert topo["is_winding_consistent"] is True
    assert topo["boundary_edges"] == 0
    assert topo["nonmanifold_edges"] == 0
    assert topo["directed_winding_conflicts"] == 0
    assert topo["euler_number"] == 2
    assert topo["connected_components"] == 1
    assert topo["signed_volume"] == pytest.approx(1.0, abs=1e-6)


def test_controlled_winding_repair_fixes_inverted_faces():
    sphere = trimesh.creation.icosphere(subdivisions=2, radius=1.0)
    v = np.asarray(sphere.vertices, dtype=np.float64).copy()
    f = np.asarray(sphere.faces, dtype=np.int64).copy()

    # Deliberately invert 5 faces (simulating V16.49 winding defect)
    flip_indices = [0, 3, 7, 12, 20]
    f[flip_indices] = f[flip_indices][:, [0, 2, 1]]
    broken = trimesh.Trimesh(vertices=v, faces=f, process=False)

    assert broken.is_winding_consistent is False
    topo_broken = analyze_topology(broken)
    assert topo_broken["directed_winding_conflicts"] > 0

    parity, flips, contradictions = solve_winding_parity(f)
    assert contradictions == 0
    assert flips == len(flip_indices)

    repaired, info = repair_winding_controlled(broken, ensure_positive_volume=True)
    assert info["watertight"] is True
    assert info["winding_consistent"] is True
    assert info["signed_volume"] > 0
    assert np.array_equal(repaired.vertices, broken.vertices)  # Zero vertex movement


def test_open_mesh_boundary_edge_count():
    # Single triangle has 3 boundary edges
    v = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0]], dtype=np.float64)
    f = np.array([[0, 1, 2]], dtype=np.int64)
    tri = trimesh.Trimesh(vertices=v, faces=f, process=False)
    _, counts = compute_edge_incidence(tri.faces)
    assert int(np.sum(counts == 1)) == 3
    topo = analyze_topology(tri)
    assert topo["is_watertight"] is False
    assert topo["boundary_edges"] == 3
