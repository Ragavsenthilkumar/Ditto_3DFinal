"""Phase 7: Six-object diversity and image-conditioning verification test suite."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.config import Settings
from app.dependencies import AppContainer, get_container
from app.main import create_app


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


def _draw_object_image(kind: str) -> bytes:
    """Create distinct synthetic reference images with unique silhouettes and colors."""
    img = Image.new("RGB", (256, 256), (245, 245, 245))
    d = ImageDraw.Draw(img)

    if kind == "apple":
        d.ellipse([68, 72, 188, 192], fill=(205, 35, 35))
        d.rectangle([124, 48, 132, 76], fill=(110, 70, 30))
    elif kind == "chair":
        # Tall backrest on left, seat, two legs
        d.rectangle([72, 36, 94, 150], fill=(140, 90, 45))
        d.rectangle([72, 130, 184, 152], fill=(160, 105, 55))
        d.rectangle([72, 152, 92, 224], fill=(120, 75, 35))
        d.rectangle([164, 152, 184, 224], fill=(120, 75, 35))
    elif kind == "water_bottle":
        # Narrow cap/neck + tall cylindrical body
        d.rectangle([114, 22, 142, 48], fill=(35, 95, 195))
        d.rectangle([98, 48, 158, 234], fill=(70, 155, 225))
    elif kind == "shoe":
        # Horizontal sole + ankle collar
        d.rectangle([34, 154, 224, 192], fill=(45, 50, 60))
        d.polygon([(34, 154), (96, 92), (140, 92), (175, 132), (224, 154)], fill=(210, 80, 45))
    elif kind == "car":
        # Wide low body + cabin + wheels
        d.rectangle([22, 132, 234, 174], fill=(35, 120, 175))
        d.polygon([(64, 132), (92, 94), (176, 94), (204, 132)], fill=(55, 150, 205))
        d.ellipse([44, 160, 84, 200], fill=(30, 30, 30))
        d.ellipse([172, 160, 212, 200], fill=(30, 30, 30))
    elif kind == "mechanical_equipment":
        # Gear/housing silhouette with central hub and flanges
        d.ellipse([58, 58, 198, 198], fill=(95, 105, 115))
        d.rectangle([36, 112, 220, 144], fill=(125, 135, 145))
        d.rectangle([112, 36, 144, 220], fill=(125, 135, 145))
    else:
        raise ValueError(f"Unknown object kind: {kind}")

    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_missing_image_fails_explicitly(tmp_path: Path):
    client = _make_client(tmp_path)
    p = client.post("/api/projects", json={"name": "No Image Test", "object_category": "Everyday Objects"}).json()
    rec = client.post(
        "/api/reconstruction",
        json={"project_id": p["project_id"], "backend": "geometry_repair_only"},
    )
    assert rec.status_code == 202
    st = client.get(f"/api/reconstruction/{rec.json()['job_id']}/status").json()
    assert st["status"] == "failed"
    assert "No uploaded image" in (st["error"] or "")


def test_six_object_diversity_conditioning(tmp_path: Path):
    client = _make_client(tmp_path)
    categories = [
        "apple",
        "chair",
        "water_bottle",
        "shoe",
        "car",
        "mechanical_equipment",
    ]

    results = []
    for cat in categories:
        proj = client.post("/api/projects", json={"name": f"{cat}_proj", "object_category": cat}).json()
        pid = proj["project_id"]

        img_bytes = _draw_object_image(cat)
        up = client.post(
            f"/api/projects/{pid}/upload-image",
            files={"file": (f"{cat}.png", BytesIO(img_bytes), "image/png")},
        )
        assert up.status_code == 200
        aid = up.json()["artifact"]["artifact_id"]

        rec = client.post(
            "/api/reconstruction",
            json={"project_id": pid, "image_artifact_id": aid, "backend": "geometry_repair_only"},
        )
        assert rec.status_code == 202
        job_id = rec.json()["job_id"]

        st = client.get(f"/api/reconstruction/{job_id}/status").json()
        assert st["status"] == "completed", f"{cat} failed: {st.get('error')}"
        cand_id = st["result_candidate_id"]

        meta = client.get(f"/api/mesh/{cand_id}/metadata").json()
        val = client.get(f"/api/mesh/{cand_id}/validation").json()
        prev = client.get(f"/api/mesh/{cand_id}/preview")
        assert prev.status_code == 200
        assert "no-store" in prev.headers.get("cache-control", "")

        dims = val["shape_fidelity"]["dimensions"]
        results.append({
            "category": cat,
            "job_id": job_id,
            "cand_id": cand_id,
            "sha256": meta["processing_config"]["source_upload_sha256"],
            "vertices": val["topology"]["vertex_count"],
            "faces": val["topology"]["face_count"],
            "dims": dims,
            "components": val["topology"]["connected_components"],
            "watertight": val["topology"]["is_watertight"],
        })

    # Verify all 6 SHA-256 hashes, job IDs, and geometries are distinct
    assert len({r["sha256"] for r in results}) == 6
    assert len({r["job_id"] for r in results}) == 6
    assert len({(r["vertices"], r["faces"]) for r in results}) >= 5

    by_cat = {r["category"]: r for r in results}
    # Water bottle must be taller than wide (Y > X)
    assert by_cat["water_bottle"]["dims"][1] > by_cat["water_bottle"]["dims"][0] * 1.5
    # Car and shoe must be wider than tall (X > Y)
    assert by_cat["car"]["dims"][0] > by_cat["car"]["dims"][1] * 1.3
    assert by_cat["shoe"]["dims"][0] > by_cat["shoe"]["dims"][1] * 1.3
    # Every output must be watertight and single-component
    assert all(r["watertight"] and r["components"] == 1 for r in results)
