"""Regression tests for Phase 8 Hybrid Dual-Branch Reconstruction."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path

import numpy as np
import pytest
import trimesh
from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings, detect_compute_device
from app.dependencies import AppContainer, get_container
from app.main import create_app
from app.services.export_service import ExportService
from app.services.hybrid_fusion import extract_cpu_appearance, fuse_appearance_onto_mesh
from app.services.shape_color_qa import evaluate_projection_qa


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


def test_hybrid_registered_as_composite_mode_without_conflict(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    reg = client.get("/api/reconstruction/models").json()
    models = {m["model_id"]: m for m in reg["models"]}
    assert "hybrid" in models
    assert models["hybrid"]["required_vram_gb"] == 2.8
    assert "hybrid_gpu_geometry_cpu_appearance" in models["hybrid"]["supported_inference_modes"]

    proj = client.post("/api/projects", json={"name": "Hybrid Conflict", "object_category": "Product"}).json()
    pid = proj["project_id"]
    img_path = tmp_path / "obj.png"
    Image.new("RGB", (64, 64), (200, 40, 40)).save(img_path)
    with img_path.open("rb") as f:
        aid = client.post(
            f"/api/projects/{pid}/upload-image",
            files={"file": ("obj.png", f, "image/png")},
        ).json()["artifact"]["artifact_id"]

    # Combining hybrid with another engine must be rejected (409)
    r = client.post(
        "/api/reconstruction",
        json={
            "project_id": pid,
            "image_artifact_id": aid,
            "backend": "hybrid",
            "backends": ["hybrid", "hunyuan3d_v21"],
        },
    )
    assert r.status_code == 409


def test_hybrid_fusion_uv_bake_and_glb_reload(tmp_path: Path) -> None:
    # Create a red square RGBA foreground image
    rgba_path = tmp_path / "red_box.png"
    canvas = np.zeros((256, 256, 4), dtype=np.uint8)
    canvas[48:208, 48:208] = [215, 35, 35, 255]
    Image.fromarray(canvas, mode="RGBA").save(rgba_path)

    # Create a neutral-grey mesh (simulating muted TripoSR vertex colors)
    mesh = trimesh.creation.box(extents=(1.0, 1.0, 1.0))
    mesh.visual.vertex_colors = np.tile([130, 130, 130, 255], (len(mesh.vertices), 1)).astype(np.uint8)

    appearance = extract_cpu_appearance(rgba_path)
    fused_mesh, fusion_meta = fuse_appearance_onto_mesh(mesh, appearance)

    assert isinstance(fused_mesh.visual, trimesh.visual.TextureVisuals)
    assert fusion_meta["front_visible_face_ratio"] > 0.0
    assert fusion_meta["unseen_face_ratio"] > 0.0
    assert fusion_meta["surface_texture_coverage"] == 1.0

    # Export and reload GLB
    paths, exp_report = ExportService().export_mesh(
        fused_mesh,
        output_dir=tmp_path / "out",
        stem="hybrid_test",
        export_glb=True,
        export_ply=False,
    )
    assert exp_report.glb_reload_valid is True
    assert paths["glb"].exists()

    reloaded = trimesh.load(paths["glb"], force="mesh", process=False)
    assert isinstance(reloaded.visual, trimesh.visual.TextureVisuals)

    qa = evaluate_projection_qa(reloaded, rgba_path)
    assert qa["silhouette_quality"] == "PASS"
    assert qa["colour_fidelity"] == "PASS"
    assert qa["delta_e_2000"] < 15.0


def test_hybrid_cuda_end_to_end(tmp_path: Path) -> None:
    hw = detect_compute_device("auto")
    if not hw["cuda_available"]:
        pytest.skip("CUDA GPU not available on this host")

    chair_img = Path("third_party/TripoSR/examples/chair.png")
    if not chair_img.exists():
        pytest.skip("third_party/TripoSR/examples/chair.png not found")

    client = _make_client(tmp_path)
    proj = client.post("/api/projects", json={"name": "Hybrid Chair", "object_category": "Furniture"}).json()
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
        json={"project_id": pid, "image_artifact_id": aid, "backend": "hybrid"},
    )
    assert rec.status_code == 202
    job_id = rec.json()["job_id"]
    assert rec.json()["selected_backend"] == "hybrid"

    st = client.get(f"/api/reconstruction/{job_id}/status").json()
    assert st["status"] == "completed", f"Hybrid job failed: {st.get('error')}"
    assert st["selected_backend"] == "hybrid"
    cand_id = st["result_candidate_id"]

    meta = client.get(f"/api/mesh/{cand_id}/metadata").json()
    cfg = meta["processing_config"]
    assert cfg["is_hybrid_fusion"] is True
    assert cfg["gpu_engine"] == "triposr"
    assert cfg["mode"] == "hybrid_triposr_cpu_texture"

    val = client.get(f"/api/mesh/{cand_id}/validation").json()
    assert val["export_validation"]["glb_reload_valid"] is True
    assert val["quality_dimensions"]["silhouette_quality"] == "PASS"
    assert val["quality_dimensions"]["colour_fidelity"] == "PASS"

    prev = client.get(f"/api/mesh/{cand_id}/preview")
    assert prev.status_code == 200
    reloaded = trimesh.load(BytesIO(prev.content), file_type="glb", force="mesh", process=False)
    assert isinstance(reloaded.visual, trimesh.visual.TextureVisuals)
