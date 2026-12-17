"""Health endpoint tests."""


def test_health_endpoint(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["app_name"] == "Ditto3D"
    assert "python_version" in data
    assert "cuda_available" in data
    assert "model_checkpoint_status" in data
    assert data["triposr_repo_available"] is True
