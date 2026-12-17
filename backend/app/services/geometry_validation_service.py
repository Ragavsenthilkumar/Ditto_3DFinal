"""Independent mesh quality and accuracy validation service (Phase Four)."""

from __future__ import annotations

from typing import Optional

import numpy as np
import trimesh

from app.core.schemas import (
    ExportValidationReport,
    GeometryReport,
    MeshValidationReport,
    OverallValidationStatus,
    ShapeFidelityReport,
    TextureReport,
    TopologyReport,
)
from app.geometry.normals import compare_face_normals, compute_dihedral_angles
from app.geometry.surface_distance import (
    compute_bounding_box_deviation,
    compute_surface_distance_metrics,
)
from app.geometry.topology import analyze_topology
from app.geometry.triangle_quality import summarize_triangle_quality


class GeometryValidationService:
    """Produces machine-readable validation reports without conflating watertightness with accuracy."""

    def validate(
        self,
        mesh: trimesh.Trimesh,
        candidate_id: str,
        source_version: str,
        source_mesh_same_topology: Optional[trimesh.Trimesh] = None,
        ground_truth_mesh: Optional[trimesh.Trimesh] = None,
        export_validation: Optional[ExportValidationReport] = None,
    ) -> MeshValidationReport:
        topo_dict = analyze_topology(mesh)
        topology = TopologyReport(**topo_dict)

        qual = summarize_triangle_quality(mesh.vertices, mesh.faces)
        dihedral = compute_dihedral_angles(mesh)

        normal_dev = None
        if (
            source_mesh_same_topology is not None
            and len(source_mesh_same_topology.faces) == len(mesh.faces)
            and np.array_equal(source_mesh_same_topology.faces, mesh.faces)
        ):
            normal_dev = compare_face_normals(
                source_mesh_same_topology.vertices,
                mesh.vertices,
                mesh.faces,
            )

        dist_metrics = None
        bbox_dev = None
        if ground_truth_mesh is not None:
            dist_metrics = compute_surface_distance_metrics(mesh, ground_truth_mesh)
            bbox_dev = compute_bounding_box_deviation(mesh, ground_truth_mesh)

        geometry = GeometryReport(
            triangle_quality_min=qual["min"],
            triangle_quality_p05=qual["p05"],
            triangle_quality_median=qual["median"],
            triangle_quality_mean=qual["mean"],
            faces_below_005=qual["below_005"],
            faces_below_010=qual["below_010"],
            dihedral_p50_deg=dihedral["p50_deg"],
            dihedral_p95_deg=dihedral["p95_deg"],
            dihedral_max_deg=dihedral["max_deg"],
            edges_above_30_deg=dihedral["above_30_deg"],
            edges_above_90_deg=dihedral["above_90_deg"],
            edges_above_150_deg=dihedral["above_150_deg"],
            normal_deviation_mean_deg=normal_dev["mean_deg"] if normal_dev else None,
            normal_deviation_median_deg=normal_dev["median_deg"] if normal_dev else None,
            normal_deviation_p95_deg=normal_dev["p95_deg"] if normal_dev else None,
            normal_deviation_max_deg=normal_dev["max_deg"] if normal_dev else None,
            faces_inverted_above_90_deg=normal_dev["above_90_deg"] if normal_dev else None,
            faces_near_reversal_above_150_deg=normal_dev["above_150_deg"] if normal_dev else None,
            symmetric_chamfer_distance=dist_metrics["symmetric_chamfer_distance"] if dist_metrics else None,
            hausdorff_distance=dist_metrics["hausdorff_distance"] if dist_metrics else None,
            point_to_surface_mean=dist_metrics["point_to_surface_mean"] if dist_metrics else None,
            point_to_surface_p95=dist_metrics["point_to_surface_p95"] if dist_metrics else None,
        )

        bounds = mesh.bounds if len(mesh.vertices) > 0 else np.zeros((2, 3))
        extents = mesh.extents if len(mesh.vertices) > 0 else np.zeros(3)
        shape_fidelity = ShapeFidelityReport(
            bounds_min=[float(x) for x in bounds[0]],
            bounds_max=[float(x) for x in bounds[1]],
            dimensions=[float(x) for x in extents],
            bounding_box_deviation=bbox_dev["bounding_box_deviation"] if bbox_dev else None,
            dimensional_deviation=bbox_dev["dimensional_deviation"] if bbox_dev else None,
            has_ground_truth_reference=ground_truth_mesh is not None,
            accuracy_verified=ground_truth_mesh is not None,
            accuracy_note=(
                "Reference-based Chamfer, Hausdorff, and point-to-surface metrics computed."
                if ground_truth_mesh is not None
                else "No ground-truth reference scan supplied; true geometric accuracy cannot yet be verified."
            ),
        )

        has_uv = hasattr(mesh.visual, "uv") and getattr(mesh.visual, "uv", None) is not None
        has_mat = hasattr(mesh.visual, "material") and getattr(mesh.visual, "material", None) is not None
        texture = TextureReport(has_uv=bool(has_uv), has_material=bool(has_mat), texture_count=1 if has_mat else 0)

        exp_val = export_validation or ExportValidationReport()

        limitations = []
        if ground_truth_mesh is None:
            limitations.append("No ground-truth reference mesh provided; geometric accuracy is unverified.")
        if dihedral["above_150_deg"] > 0:
            limitations.append(
                f"Mesh has {dihedral['above_150_deg']} adjacent face pairs with dihedral angle > 150 deg (possible geometric folds)."
            )
        if normal_dev and normal_dev["above_90_deg"] > 0:
            limitations.append(
                f"{normal_dev['above_90_deg']} faces show normal deviation > 90 deg relative to source."
            )

        # Overall status gate
        topo_ok = (
            topology.is_watertight
            and topology.is_winding_consistent
            and topology.nonmanifold_edges == 0
            and topology.directed_winding_conflicts == 0
        )
        normal_ok = not (normal_dev and normal_dev["above_90_deg"] > 0)

        if not topo_ok or not normal_ok:
            overall = OverallValidationStatus.FAIL
        elif dihedral["above_150_deg"] > 0 or ground_truth_mesh is None:
            overall = OverallValidationStatus.NEEDS_REVIEW
        else:
            overall = OverallValidationStatus.PASS

        return MeshValidationReport(
            candidate_id=candidate_id,
            source_version=source_version,
            topology=topology,
            geometry=geometry,
            shape_fidelity=shape_fidelity,
            texture=texture,
            export_validation=exp_val,
            overall_status=overall,
            limitations=limitations,
        )
