"""Download, history, and batch archive tests."""

import json
from app.services.archive_service import ArchiveService
from app.core.paths import StoragePaths


def test_download_missing_glb_returns_404(client):
    res = client.get("/api/download/missing123")
    assert res.status_code == 404


def test_history_initially_empty(client):
    res = client.get("/api/history")
    assert res.status_code == 200
    data = res.json()
    assert data["total"] == 0
    assert data["items"] == []


def test_archive_service_creates_zip_and_report(tmp_path):
    paths = StoragePaths(root=tmp_path / "storage")
    service = ArchiveService(paths=paths)

    dummy_glb = tmp_path / "Ditto3D_Chair.glb"
    dummy_glb.write_bytes(b"glTF-dummy-bytes")

    zip_path, report_path = service.create_batch_package(
        batch_id="batch_test01",
        items=[{"model_name": "Ditto3D_Chair", "status": "SUCCESS"}],
        glb_files=[("Ditto3D_Chair.glb", dummy_glb)],
    )

    assert zip_path.is_file()
    assert report_path.is_file()
    report_data = json.loads(report_path.read_text(encoding="utf-8"))
    assert report_data[0]["model_name"] == "Ditto3D_Chair"
