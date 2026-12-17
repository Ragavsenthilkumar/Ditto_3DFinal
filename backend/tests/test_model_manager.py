"""Regression tests for the Global Model Selection and Execution Manager."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

import pytest
import torch
from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings
from app.core.exceptions import (
    DependencyUnavailableError,
    InsufficientVRAMError,
    ModelExecutionError,
    ModelSelectionConflictError,
)
from app.dependencies import AppContainer, get_container
from app.main import create_app


def _make_client_and_project(tmp_path: Path) -> tuple[TestClient, AppContainer, str, str]:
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
    client = TestClient(app)

    proj = client.post(
        "/api/projects",
        json={"name": "Model Manager Test", "object_category": "Product"},
    ).json()
    pid = proj["project_id"]

    img_path = tmp_path / "obj.png"
    Image.new("RGB", (64, 64), (180, 60, 40)).save(img_path)
    with img_path.open("rb") as f:
        up = client.post(
            f"/api/projects/{pid}/upload-image",
            files={"file": ("obj.png", f, "image/png")},
        )
    assert up.status_code == 200
    aid = up.json()["artifact"]["artifact_id"]
    return client, container, pid, aid


def test_registry_endpoint_lists_all_models_exclusively(tmp_path: Path) -> None:
    client, _, _, _ = _make_client_and_project(tmp_path)
    resp = client.get("/api/reconstruction/models")
    assert resp.status_code == 200
    data = resp.json()
    assert data["exclusive_mode"] is True
    ids = {m["model_id"]: m for m in data["models"]}
    assert set(ids.keys()) == {"triposr", "hunyuan3d_v21", "hybrid", "geometry_repair_only"}
    assert ids["triposr"]["required_vram_gb"] == 2.8
    assert ids["hunyuan3d_v21"]["required_vram_gb"] == 6.8
    assert "image/png" in ids["triposr"]["supported_input_formats"]


def test_simultaneous_multi_model_selection_is_rejected(tmp_path: Path) -> None:
    client, container, pid, aid = _make_client_and_project(tmp_path)

    # 1. Multiple models in backends array -> 409 Conflict
    r1 = client.post(
        "/api/reconstruction",
        json={
            "project_id": pid,
            "image_artifact_id": aid,
            "backend": "triposr",
            "backends": ["triposr", "hunyuan3d_v21"],
        },
    )
    assert r1.status_code == 409
    assert "Conflicting model selection" in r1.json()["detail"]

    # 2. Delimited multi-model string -> 409 Conflict
    r2 = client.post(
        "/api/reconstruction",
        json={
            "project_id": pid,
            "image_artifact_id": aid,
            "backend": "triposr+hunyuan3d_v21",
        },
    )
    assert r2.status_code == 409
    assert "multiple engines cannot be combined" in r2.json()["detail"]

    with pytest.raises(ModelSelectionConflictError):
        container.model_manager.validate_selection("triposr,hunyuan3d_v21")


def test_hunyuan_alone_fails_explicitly_without_silent_fallback(tmp_path: Path) -> None:
    client, _, pid, aid = _make_client_and_project(tmp_path)
    resp = client.post(
        "/api/reconstruction",
        json={
            "project_id": pid,
            "image_artifact_id": aid,
            "backend": "hunyuan3d_v21",
        },
    )
    # hy3dshape is not installed -> 503 DependencyUnavailableError (or 422 if VRAM insufficient)
    assert resp.status_code in (503, 422)
    assert "Hunyuan3D-2.1" in resp.json()["detail"]


def test_missing_checkpoint_rejected_before_inference(tmp_path: Path) -> None:
    client, container, pid, aid = _make_client_and_project(tmp_path)

    with patch.object(
        container.reconstruction.gpu_adapter,
        "resolve_triposr_checkpoint",
        side_effect=DependencyUnavailableError("Local TripoSR checkpoint not found in cache."),
    ):
        resp = client.post(
            "/api/reconstruction",
            json={
                "project_id": pid,
                "image_artifact_id": aid,
                "backend": "triposr",
            },
        )
    assert resp.status_code == 503
    assert "checkpoint" in resp.json()["detail"].lower()


def test_insufficient_vram_rejected_before_inference(tmp_path: Path) -> None:
    client, container, pid, aid = _make_client_and_project(tmp_path)

    fake_hw = {
        "requested": "auto",
        "active_device": "cuda:0",
        "cuda_available": True,
        "gpu_name": "NVIDIA Quadro T2000 Max-Q",
        "total_vram_gb": 4.0,
        "free_vram_gb": 3.5,
    }
    with (
        patch.object(container.model_manager, "inspect_hardware", return_value=fake_hw),
        patch.object(
            container.reconstruction.gpu_adapter,
            "check_availability",
            return_value={
                "backend": "hunyuan3d_v21",
                "hardware": fake_hw,
                "packages_available": True,
                "missing_dependencies": [],
            },
        ),
        patch.object(
            container.model_manager,
            "_check_checkpoint",
            return_value=(True, "available", "Local cache: mock"),
        ),
    ):
        with pytest.raises(InsufficientVRAMError) as exc_info:
            container.model_manager.validate_before_inference("hunyuan3d_v21")
        assert "6.8 GB" in str(exc_info.value)

        resp = client.post(
            "/api/reconstruction",
            json={
                "project_id": pid,
                "image_artifact_id": aid,
                "backend": "hunyuan3d_v21",
            },
        )
        assert resp.status_code == 422
        assert "VRAM" in resp.json()["detail"]


def test_cuda_oom_in_hunyuan_raises_explicit_model_execution_error(tmp_path: Path) -> None:
    _, container, _, _ = _make_client_and_project(tmp_path)
    adapter = container.reconstruction.gpu_adapter

    class _OomPipeline:
        def __call__(self, **_kwargs):
            raise torch.cuda.OutOfMemoryError("CUDA out of memory")

    adapter._hunyuan_pipeline = _OomPipeline()
    with patch("builtins.__import__", wraps=__import__) as mock_imp:
        # Inject a fake hy3dshape module so _run_hunyuan3d proceeds to call _hunyuan_pipeline
        import sys
        import types

        fake_mod = types.ModuleType("hy3dshape.pipelines")
        fake_mod.Hunyuan3DDiTFlowMatchingPipeline = object  # type: ignore[attr-defined]
        fake_pkg = types.ModuleType("hy3dshape")
        sys.modules["hy3dshape"] = fake_pkg
        sys.modules["hy3dshape.pipelines"] = fake_mod
        try:
            with pytest.raises(ModelExecutionError) as exc_info:
                adapter._run_hunyuan3d(
                    image=Image.new("RGB", (64, 64)),
                    device="cpu",
                    num_inference_steps=1,
                    guidance_scale=5.0,
                    octree_resolution=64,
                    num_chunks=100,
                )
            assert "OutOfMemoryError" in str(exc_info.value)
        finally:
            sys.modules.pop("hy3dshape.pipelines", None)
            sys.modules.pop("hy3dshape", None)
            _ = mock_imp


def test_exclusive_engine_releases_inactive_gpu_model(tmp_path: Path) -> None:
    _, container, _, _ = _make_client_and_project(tmp_path)
    adapter = container.reconstruction.gpu_adapter
    adapter._triposr_model = object()
    adapter._hunyuan_pipeline = object()

    container.model_manager.acquire_exclusive_engine("triposr")
    assert container.model_manager.active_model_id == "triposr"
    assert adapter._triposr_model is not None
    assert adapter._hunyuan_pipeline is None

    adapter._hunyuan_pipeline = object()
    container.model_manager.acquire_exclusive_engine("hunyuan3d_v21")
    assert container.model_manager.active_model_id == "hunyuan3d_v21"
    assert adapter._triposr_model is None
    assert adapter._hunyuan_pipeline is not None
