"""API integration tests for ISAII FastAPI endpoints."""

from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings
from app.dependencies import AppContainer, get_container
from app.main import create_app


def _make_test_client(tmp_path: Path) -> TestClient:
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


def test_health_and_baseline_candidates(tmp_path: Path):
    client = _make_test_client(tmp_path)
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    cands = client.get("/api/mesh/candidates").json()
    ids = {c["candidate_id"]: c["status"] for c in cands}
    assert ids["apple_v16_52_fallback"] == "approved_fallback"
    assert ids["apple_v16_64_rejected"] == "rejected_candidate"

    # Promoting rejected V16.64 must return 403
    promo = client.post("/api/mesh/apple_v16_64_rejected/promote?target_status=production_candidate")
    assert promo.status_code == 403


def test_full_project_upload_reconstruction_and_scene_flow(tmp_path: Path):
    client = _make_test_client(tmp_path)

    # 1. Create project
    p_resp = client.post("/api/projects", json={"name": "Apple Test", "object_category": "apple"})
    assert p_resp.status_code == 201
    project_id = p_resp.json()["project_id"]

    # 2. Upload synthetic PNG
    img = Image.new("RGB", (256, 256), (255, 255, 255))
    for x in range(80, 176):
        for y in range(80, 176):
            img.putpixel((x, y), (200, 30, 30))
    buf = BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    up_resp = client.post(
        f"/api/projects/{project_id}/upload-image",
        files={"file": ("apple.png", buf, "image/png")},
    )
    assert up_resp.status_code == 200
    img_aid = up_resp.json()["artifact"]["artifact_id"]

    # 3. Start background reconstruction (geometry_repair_only CPU path)
    rec_resp = client.post(
        "/api/reconstruction",
        json={"project_id": project_id, "image_artifact_id": img_aid, "backend": "geometry_repair_only"},
    )
    assert rec_resp.status_code == 202
    job_id = rec_resp.json()["job_id"]

    # 4. Check job status (TestClient runs BackgroundTasks synchronously before returning)
    st_resp = client.get(f"/api/reconstruction/{job_id}/status")
    assert st_resp.status_code == 200
    st = st_resp.json()
    assert st["status"] == "completed"
    assert st["progress_percent"] == 100.0
    assert len(st["stages"]) == 17
    cand_id = st["result_candidate_id"]

    # 5. Fetch metadata, validation, and GLB preview
    meta = client.get(f"/api/mesh/{cand_id}/metadata")
    assert meta.status_code == 200
    val = client.get(f"/api/mesh/{cand_id}/validation")
    assert val.status_code == 200
    assert val.json()["export_validation"]["glb_reload_valid"] is True

    prev = client.get(f"/api/mesh/{cand_id}/preview")
    assert prev.status_code == 200
    assert len(prev.content) > 100

    # 6. Compose two-object scene using the generated candidate
    sc_resp = client.post(
        "/api/scenes/compose",
        json={
            "scene_name": "apple_pair",
            "objects": [
                {"mesh_id": cand_id, "label": "apple_left", "position": [-1.0, 0.0, 0.0]},
                {"mesh_id": cand_id, "label": "apple_right", "position": [1.0, 0.0, 0.0]},
            ],
        },
    )
    assert sc_resp.status_code == 201
    sc_data = sc_resp.json()
    assert sc_data["object_count"] == 2
    assert sc_data["reload_valid"] is True

    # 7. Download scene GLB artifact
    dl = client.get(f"/api/artifacts/{sc_data['glb_artifact_id']}/download")
    assert dl.status_code == 200
    assert len(dl.content) > 100
