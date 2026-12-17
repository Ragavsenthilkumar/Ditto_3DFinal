"""Generation API validation and job lifecycle tests."""

import io
import time
from PIL import Image


def _upload_sample(client) -> str:
    buf = io.BytesIO()
    Image.new("RGB", (128, 128), color=(200, 80, 60)).save(buf, format="PNG")
    res = client.post(
        "/api/upload",
        files={"file": ("chair.png", buf.getvalue(), "image/png")},
    )
    assert res.status_code == 200
    return res.json()["upload_id"]


def test_generate_missing_upload_returns_404(client):
    res = client.post("/api/generate", json={"upload_id": "nonexistent123"})
    assert res.status_code == 404


def test_job_status_not_found(client):
    res = client.get("/api/generate/missingjob99/status")
    assert res.status_code == 404


def test_generate_queues_and_handles_missing_runtime_gracefully(client):
    upload_id = _upload_sample(client)
    res = client.post(
        "/api/generate",
        json={"upload_id": upload_id, "model_name": "Ditto3D_TestChair"},
    )
    assert res.status_code == 200
    job = res.json()
    assert job["model_name"] == "Ditto3D_TestChair"
    assert job["status"] in ("queued", "running", "succeeded", "failed")

    # Poll briefly so background thread settles (either succeeds if GPU+deps exist or fails cleanly)
    for _ in range(10):
        status_res = client.get(f"/api/generate/{job['job_id']}/status")
        assert status_res.status_code == 200
        if status_res.json()["status"] in ("succeeded", "failed"):
            break
        time.sleep(0.2)
