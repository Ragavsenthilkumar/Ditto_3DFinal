"""Unit tests for candidate management, V16.52/V16.64 policies, export reload, and validation."""

from pathlib import Path

import pytest
import trimesh

from app.core.exceptions import CandidatePolicyError, ImmutableAssetError
from app.core.schemas import CandidateStatus, OverallValidationStatus, SceneComposeRequest, SceneObjectPlacement
from app.services.export_service import ExportService
from app.services.geometry_validation_service import GeometryValidationService
from app.services.mesh_repair_service import MeshRepairService
from app.services.scene_service import SceneService
from app.storage.artifact_manager import ArtifactManager


def test_candidate_registry_preserves_v16_52_and_blocks_v16_64(tmp_path: Path):
    mgr = ArtifactManager(tmp_path)
    v52 = mgr.get_candidate("apple_v16_52_fallback")
    v64 = mgr.get_candidate("apple_v16_64_rejected")

    assert v52.status == CandidateStatus.APPROVED_FALLBACK
    assert v64.status == CandidateStatus.REJECTED

    with pytest.raises(CandidatePolicyError):
        mgr.promote_candidate("apple_v16_64_rejected", CandidateStatus.PRODUCTION)

    with pytest.raises(CandidatePolicyError):
        MeshRepairService().run_v16_64_laplacian_repair()


def test_export_and_reload_validation(tmp_path: Path):
    sphere = trimesh.creation.icosphere(subdivisions=2, radius=0.5)
    exp = ExportService()
    paths, report = exp.export_mesh(sphere, tmp_path, stem="test_sphere")
    assert paths["glb"].exists()
    assert paths["ply"].exists()
    assert report.glb_exported is True
    assert report.ply_exported is True
    assert report.glb_reload_valid is True
    assert report.reloaded_vertex_count == len(sphere.vertices)
    assert report.reloaded_face_count == len(sphere.faces)


def test_validation_report_without_reference(tmp_path: Path):
    sphere = trimesh.creation.icosphere(subdivisions=2, radius=0.5)
    val = GeometryValidationService()
    report = val.validate(sphere, candidate_id="c1", source_version="test")
    assert report.topology.is_watertight is True
    assert report.shape_fidelity.has_ground_truth_reference is False
    assert report.shape_fidelity.accuracy_verified is False
    assert report.overall_status == OverallValidationStatus.NEEDS_REVIEW
    assert len(report.limitations) >= 1


def test_immutable_artifact_protection(tmp_path: Path):
    mgr = ArtifactManager(tmp_path)
    f = tmp_path / "source.txt"
    f.write_text("immutable", encoding="utf-8")
    mgr.register_artifact("source.txt", "input_image", f, immutable=True, artifact_id="fixed_id")
    with pytest.raises(ImmutableAssetError):
        mgr.register_artifact("source.txt", "input_image", f, immutable=True, artifact_id="fixed_id")


def test_two_object_scene_composition(tmp_path: Path):
    exp = ExportService()
    s1 = trimesh.creation.icosphere(subdivisions=2, radius=0.4)
    s2 = trimesh.creation.box()
    p1 = tmp_path / "obj1.glb"
    p2 = tmp_path / "obj2.glb"
    s1.export(p1)
    s2.export(p2)

    scene_svc = SceneService(tmp_path / "scenes", exp)
    req = SceneComposeRequest(
        scene_name="two_object_test",
        objects=[
            SceneObjectPlacement(mesh_id="m1", label="apple", position=[-1.0, 0.0, 0.0]),
            SceneObjectPlacement(mesh_id="m2", label="cube", position=[1.0, 0.0, 0.0]),
        ],
        min_separation=0.2,
    )
    resp, out_glb = scene_svc.compose_scene(req, {"m1": p1, "m2": p2})
    assert resp.object_count == 2
    assert resp.reload_valid is True
    assert out_glb.exists()
    assert len(resp.warnings) == 0
