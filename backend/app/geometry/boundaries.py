"""Boundary loop extraction, ordered traversal, and Ring-N patch expansion.

Migrated from notebook cells:
- Cell 153: fixed order_loop traversal (first = min(adj[start]))
- Cell 533 (V16.5): boundary loop diagnosis
- Cell 602 (V16.62): boundary vertex degree & loop closure audit
- Cell 603 (V16.63): adaptive Ring-N patch expansion
"""

from __future__ import annotations

from collections import Counter, defaultdict
from typing import Dict, List, Tuple

import numpy as np
import trimesh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

from .topology import compute_edge_incidence


def extract_boundary_edges(faces: np.ndarray) -> np.ndarray:
    """Return all boundary edges (edges with incidence == 1)."""
    unique_edges, counts = compute_edge_incidence(faces)
    return unique_edges[counts == 1]


def order_boundary_loop(edges: np.ndarray) -> List[int]:
    """Order a single closed degree-2 boundary loop (Cell 153 fix)."""
    if len(edges) == 0:
        return []
    adj: Dict[int, List[int]] = defaultdict(list)
    for a, b in edges:
        ia, ib = int(a), int(b)
        adj[ia].append(ib)
        adj[ib].append(ia)

    if not all(len(nbrs) == 2 for nbrs in adj.values()):
        raise ValueError("Boundary component is not a simple degree-2 closed loop.")

    start = min(adj.keys())
    first = min(adj[start])
    loop = [start, first]
    prev, curr = start, first

    while True:
        candidates = [n for n in adj[curr] if n != prev]
        if len(candidates) != 1:
            raise ValueError("Loop ordering encountered branching or open endpoint.")
        nxt = candidates[0]
        if nxt == start:
            break
        loop.append(nxt)
        prev, curr = curr, nxt
        if len(loop) > len(adj) + 1:
            raise ValueError("Loop traversal exceeded vertex count.")

    return loop


def analyze_boundary_topology(faces: np.ndarray, total_vertices: int) -> dict:
    """Analyze boundary edges, vertex degree distribution, and connected boundary components (V16.62)."""
    boundary = extract_boundary_edges(faces)
    if len(boundary) == 0:
        return {
            "boundary_edges": 0,
            "boundary_vertices": 0,
            "boundary_components": 0,
            "closed_loops": 0,
            "branch_vertices": 0,
            "endpoint_vertices": 0,
            "all_closed_loops": True,
            "loops": [],
        }

    vertices = np.unique(boundary)
    degree = Counter(int(v) for v in boundary.flatten())

    lookup = np.full(total_vertices, -1, dtype=np.int64)
    lookup[vertices] = np.arange(len(vertices), dtype=np.int64)
    r = lookup[boundary[:, 0]]
    c = lookup[boundary[:, 1]]
    bg = coo_matrix(
        (np.ones(2 * len(r)), (np.concatenate([r, c]), np.concatenate([c, r]))),
        shape=(len(vertices), len(vertices)),
    ).tocsr()
    n_comp, labels = connected_components(bg, directed=False)

    comp_summaries = []
    closed_loops = 0
    total_branches = 0
    total_endpoints = 0

    for k in range(n_comp):
        ids = vertices[labels == k]
        comp_mask = np.all(np.isin(boundary, ids), axis=1)
        comp_edges = boundary[comp_mask]
        degs = np.array([degree[int(v)] for v in ids])
        deg1 = int(np.sum(degs == 1))
        deg_gt2 = int(np.sum(degs > 2))
        is_closed = bool(np.all(degs == 2))
        if is_closed:
            closed_loops += 1
        total_endpoints += deg1
        total_branches += deg_gt2
        comp_summaries.append({
            "component": int(k),
            "vertices": int(len(ids)),
            "edges": int(len(comp_edges)),
            "closed_loop": is_closed,
            "degree_1": deg1,
            "degree_above_2": deg_gt2,
        })

    return {
        "boundary_edges": int(len(boundary)),
        "boundary_vertices": int(len(vertices)),
        "boundary_components": int(n_comp),
        "closed_loops": int(closed_loops),
        "branch_vertices": int(total_branches),
        "endpoint_vertices": int(total_endpoints),
        "all_closed_loops": bool(closed_loops == n_comp and total_branches == 0),
        "loops": comp_summaries,
    }


def expand_face_patch(mesh: trimesh.Trimesh, seed_face_mask: np.ndarray, rings: int) -> np.ndarray:
    """Expand a boolean face mask by `rings` face-adjacency hops (V16.63, Cell 603)."""
    n_faces = len(mesh.faces)
    current = np.asarray(seed_face_mask, dtype=bool).copy()
    if rings <= 0 or n_faces == 0:
        return current

    adj = np.asarray(mesh.face_adjacency, dtype=np.int64)
    if len(adj) == 0:
        return current

    rows = np.concatenate([adj[:, 0], adj[:, 1]])
    cols = np.concatenate([adj[:, 1], adj[:, 0]])
    graph = coo_matrix((np.ones(len(rows)), (rows, cols)), shape=(n_faces, n_faces)).tocsr()

    for _ in range(rings):
        ids = np.where(current)[0]
        if len(ids) == 0:
            break
        neighbours = np.unique(graph[ids].indices)
        current[neighbours] = True
    return current
