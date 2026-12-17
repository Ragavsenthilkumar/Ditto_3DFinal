"""Topology validation, edge-valence analysis, and BFS 2-coloring winding repair.

Migrated from notebook cells:
- Cell 533 (V16.5): edge incidence & boundary/non-manifold counts
- Cell 585 (V16.51): directed-edge incidence & BFS 2-coloring parity solver
- Cells 587-588 (V16.52 / V16.52.1): controlled winding repair & reload validation
- Cell 598 (V16.59): dominant transition topology audit
"""

from __future__ import annotations

from collections import deque
from typing import Dict, Tuple

import numpy as np
import trimesh


def compute_edge_incidence(faces: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
    """Compute sorted unique undirected edges and their face-incidence counts.

    Avoids non-existent Trimesh attributes (`edges_unique_counts`, `edges_boundary`)
    that caused errors in notebook Cells 530 and 587.
    """
    f = np.asarray(faces, dtype=np.int64)
    if len(f) == 0:
        return np.empty((0, 2), dtype=np.int64), np.empty((0,), dtype=np.int64)
    edges = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], axis=0)
    edges_sorted = np.sort(edges, axis=1)
    unique_edges, counts = np.unique(edges_sorted, axis=0, return_counts=True)
    return unique_edges, counts


def count_directed_winding_conflicts(faces: np.ndarray) -> int:
    """Count undirected edges shared by two faces with the same directed orientation."""
    f = np.asarray(faces, dtype=np.int64)
    if len(f) == 0:
        return 0
    directed: Dict[Tuple[int, int], int] = {}
    conflicts = 0
    for tri in f:
        for a, b in ((int(tri[0]), int(tri[1])), (int(tri[1]), int(tri[2])), (int(tri[2]), int(tri[0]))):
            key = (a, b)
            directed[key] = directed.get(key, 0) + 1
    seen_pairs = set()
    for (a, b), cnt in directed.items():
        pair = (min(a, b), max(a, b))
        if pair in seen_pairs:
            continue
        seen_pairs.add(pair)
        rev = directed.get((b, a), 0)
        # On a manifold edge, consistent winding has cnt == 1 and rev == 1.
        if (cnt > 1 and rev == 0) or (cnt > 0 and rev == 0 and directed.get((b, a), 0) == 0 and False):
            pass
        if cnt >= 2:
            conflicts += 1
    return conflicts


def count_degenerate_and_duplicate_faces(mesh: trimesh.Trimesh, area_eps: float = 1e-12) -> Tuple[int, int]:
    """Return (degenerate_face_count, duplicate_face_count)."""
    if len(mesh.faces) == 0:
        return 0, 0
    areas = np.asarray(mesh.area_faces, dtype=np.float64)
    degenerate = int(np.sum(areas <= area_eps))
    sorted_faces = np.sort(np.asarray(mesh.faces, dtype=np.int64), axis=1)
    _, counts = np.unique(sorted_faces, axis=0, return_counts=True)
    duplicates = int(np.sum(counts - 1))
    return degenerate, duplicates


def analyze_topology(mesh: trimesh.Trimesh) -> dict:
    """Run full read-only topology audit on a Trimesh."""
    v = np.asarray(mesh.vertices)
    f = np.asarray(mesh.faces)
    unique_edges, counts = compute_edge_incidence(f)
    boundary_edges = int(np.sum(counts == 1))
    nonmanifold_edges = int(np.sum(counts > 2))

    used_vertices = len(np.unique(f)) if len(f) > 0 else 0
    unreferenced = int(len(v) - used_vertices)
    degenerate, duplicates = count_degenerate_and_duplicate_faces(mesh)

    try:
        components = len(mesh.split(only_watertight=False)) if len(f) > 0 else 0
    except Exception:
        components = 0

    try:
        euler = int(mesh.euler_number)
    except Exception:
        euler = int(len(v) - len(unique_edges) + len(f))

    is_watertight = bool(mesh.is_watertight)
    is_winding = bool(mesh.is_winding_consistent)
    signed_vol = float(mesh.volume) if is_watertight else None
    surface_area = float(mesh.area) if len(f) > 0 else 0.0

    # Directed winding conflicts across shared edges
    conflicts = 0
    if len(f) > 0:
        edge_map: Dict[Tuple[int, int], list] = {}
        for fi, tri in enumerate(f):
            for a, b in ((int(tri[0]), int(tri[1])), (int(tri[1]), int(tri[2])), (int(tri[2]), int(tri[0]))):
                key = (min(a, b), max(a, b))
                edge_map.setdefault(key, []).append((fi, a < b))
        for entries in edge_map.values():
            if len(entries) == 2 and entries[0][1] == entries[1][1]:
                conflicts += 1

    return {
        "vertex_count": int(len(v)),
        "face_count": int(len(f)),
        "connected_components": int(components),
        "is_watertight": is_watertight,
        "is_winding_consistent": is_winding,
        "boundary_edges": boundary_edges,
        "nonmanifold_edges": nonmanifold_edges,
        "directed_winding_conflicts": int(conflicts),
        "euler_number": euler,
        "degenerate_faces": degenerate,
        "duplicate_faces": duplicates,
        "unreferenced_vertices": unreferenced,
        "signed_volume": signed_vol,
        "surface_area": surface_area,
    }


def solve_winding_parity(faces: np.ndarray) -> Tuple[np.ndarray, int, int]:
    """Solve BFS 2-coloring face orientation parity (V16.51, Cell 585).

    Returns (flip_parity, flips_needed, contradictions).
    flip_parity[i] == 1 means face i should have its winding reversed.
    """
    f = np.asarray(faces, dtype=np.int64)
    n_faces = len(f)
    if n_faces == 0:
        return np.zeros(0, dtype=np.int8), 0, 0

    edge_map: Dict[Tuple[int, int], list] = {}
    for fi, tri in enumerate(f):
        for a, b in ((int(tri[0]), int(tri[1])), (int(tri[1]), int(tri[2])), (int(tri[2]), int(tri[0]))):
            key = (min(a, b), max(a, b))
            edge_map.setdefault(key, []).append((fi, a < b))

    adj: list[list[tuple[int, int]]] = [[] for _ in range(n_faces)]
    for entries in edge_map.values():
        if len(entries) == 2:
            (f0, d0), (f1, d1) = entries
            # Consistent winding requires opposite directions (d0 != d1)
            rel = 0 if d0 != d1 else 1
            adj[f0].append((f1, rel))
            adj[f1].append((f0, rel))

    parity = np.full(n_faces, -1, dtype=np.int8)
    contradictions = 0

    for start in range(n_faces):
        if parity[start] != -1:
            continue
        parity[start] = 0
        q = deque([start])
        while q:
            u = q.popleft()
            for v, rel in adj[u]:
                expected = parity[u] ^ rel
                if parity[v] == -1:
                    parity[v] = expected
                    q.append(v)
                elif parity[v] != expected:
                    contradictions += 1

    # Choose minority flip if single component, or keep 0-rooted parity
    flips = int(np.sum(parity == 1))
    if flips > n_faces // 2:
        parity = 1 - parity
        flips = int(np.sum(parity == 1))

    return parity, flips, contradictions


def repair_winding_controlled(
    mesh: trimesh.Trimesh,
    ensure_positive_volume: bool = True,
) -> Tuple[trimesh.Trimesh, dict]:
    """Controlled winding repair with zero vertex movement (V16.52, Cells 587-588)."""
    v = np.asarray(mesh.vertices, dtype=np.float64).copy()
    f = np.asarray(mesh.faces, dtype=np.int64).copy()

    parity, flips, contradictions = solve_winding_parity(f)
    if contradictions > 0:
        raise ValueError(f"Non-orientable or conflicting winding graph ({contradictions} contradictions).")

    flip_mask = parity == 1
    f[flip_mask] = f[flip_mask][:, [0, 2, 1]]

    repaired = trimesh.Trimesh(vertices=v, faces=f, process=False)

    volume_flipped = False
    if ensure_positive_volume and repaired.is_watertight and repaired.volume < 0:
        f = f[:, [0, 2, 1]]
        repaired = trimesh.Trimesh(vertices=v, faces=f, process=False)
        volume_flipped = True

    info = {
        "faces_reoriented": int(flips),
        "contradictions": int(contradictions),
        "global_volume_flipped": volume_flipped,
        "watertight": bool(repaired.is_watertight),
        "winding_consistent": bool(repaired.is_winding_consistent),
        "signed_volume": float(repaired.volume) if repaired.is_watertight else None,
    }
    return repaired, info
