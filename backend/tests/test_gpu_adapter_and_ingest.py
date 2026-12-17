"""Automated tests for GPUInferenceAdapter, local TripoSR CUDA inference, and Kaggle-to-local GLB ingestion."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path

import pytest
import trimesh
from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings, detect_compute_device
from app.core.exceptions import DependencyUnavailableError
from app.dependencies import AppContainer, get_container
from app.main import create_app
from app.services.reconstruction_service import ReconstructionService


def _make_client(tmp_path: Path) -> TestClient:
    settings = Settings(
        storage_root=tmp_path / "data",
        input_dir=tmp_path / "data/inputs",
        checkpoint_dir=tmp_path / "data/checkpoints",
        temp_dir=tmp_path / "data/temp",
        generated_mesh_dir=tmp_path / "data/meshes",
        report_dir=tmp_path / "data/reports",
        production_dir=tmp_path / "data/production",
        scene_dir=tmp_path / "data/scenes",
    )
    settings.ensure_directories()
    container = AppContainer(settings)
    app = create_app()
    app.dependency_overrides[get_container] = lambda: container
    return TestClient(app)


def test_hunyuan_fails_explicitly_when_unavailable(tmp_path: Path):
    settings = Settings(storage_root=tmp_path / "data")
    settings.ensure_directories()
    svc = ReconstructionService(settings)

    img_path = tmp_path / "chair.png"
    Image.new("RGB", (64, 64), (100, 140, 180)).save(img_path)

    with pytest.raises(DependencyUnavailableError):
        svc.run_inference(img_path, backend="hunyuan3d_v21", job_id="job_test_neural")


def test_local_triposr_cuda_end_to_end(tmp_path: Path):
    hw = detect_compute_device("auto")
    if not hw["cuda_available"]:
        pytest.skip("CUDA GPU not available on this host")

    chair_img = Path("third_party/TripoSR/examples/chair.png")
    if not chair_img.exists():
        pytest.skip("third_party/TripoSR/examples/chair.png not found")

    client = _make_client(tmp_path)
    proj = client.post("/api/projects", json={"name": "Local TripoSR Chair", "object_category": "Furniture"}).json()
    pid = proj["project_id"]

    with chair_img.open("rb") as f:
        up = client.post(
            f"/api/projects/{pid}/upload-image",
            files={"file": ("chair.png", f, "image/png")},
        )
    assert up.status_code == 200
    aid = up.json()["artifact"]["artifact_id"]

    rec = client.post(
        "/api/reconstruction",
        json={"project_id": pid, "image_artifact_id": aid, "backend": "triposr"},
    )
    assert rec.status_code == 202
    job_id = rec.json()["job_id"]

    st = client.get(f"/api/reconstruction/{job_id}/status").json()
    assert st["status"] == "completed", f"TripoSR job failed: {st.get('error')}"
    cand_id = st["result_candidate_id"]

    meta = client.get(f"/api/mesh/{cand_id}/metadata").json()
    cfg = meta["processing_config"]
    assert cfg["is_neural_reconstruction"] is True
    assert cfg["mode"] == "neural_triposr"
    assert cfg["inference_device"] == "cuda:0"
    assert cfg["peak_gpu_memory_mb"] > 0

    val = client.get(f"/api/mesh/{cand_id}/validation").json()
    assert val["export_validation"]["glb_reload_valid"] is True
    assert val["topology"]["vertex_count"] > 1000
    assert val["topology"]["face_count"] > 1000

    prev = client.get(f"/api/mesh/{cand_id}/preview")
    assert prev.status_code == 200
    reloaded = trimesh.load(BytesIO(prev.content), file_type="glb", force="mesh", process=False)
    assert len(reloaded.vertices) == val["topology"]["vertex_count"]
    assert hasattr(reloaded.visual, "vertex_colors") and reloaded.visual.vertex_colors is not None


def test_kaggle_external_glb_ingestion_and_reload_validation(tmp_path: Path):
    client = _make_client(tmp_path)
    proj = client.post("/api/projects", json={"name": "Kaggle Chair", "object_category": "Furniture"}).json()
    pid = proj["project_id"]

    chair_mesh = trimesh.creation.box(extents=[0.8, 1.4, 0.7])
    glb_bytes = chair_mesh.export(file_type="glb")

    resp = client.post(
        "/api/reconstruction/ingest-external",
        data={
            "project_id": pid,
            "source_image_sha256": "abc123def456",
            "model_version": "tencent/Hunyuan3D-2.1",
            "checkpoint_version": "hunyuan3d-dit-v2-1/model.fp16.ckpt",
            "inference_device": "cuda:0",
            "inference_duration_ms": "41250.5",
            "job_id": "kaggle_chair_01",
        },
        files={"glb_file": ("chair_gpu.glb", BytesIO(glb_bytes), "model/gltf-binary")},
    )
    assert resp.status_code == 201
    cand = resp.json()
    assert cand["processing_config"]["is_neural_reconstruction"] is True
    assert cand["processing_config"]["model_version"] == "tencent/Hunyuan3D-2.1"
    assert cand["processing_config"]["source_upload_sha256"] == "abc123def456"
    assert cand["validation_report"]["export_validation"]["glb_reload_valid"] is True
    assert cand["validation_report"]["topology"]["vertex_count"] == len(chair_mesh.vertices)

    prev = client.get(f"/api/mesh/{cand['candidate_id']}/preview")
    assert prev.status_code == 200
    assert len(prev.content) > 100
