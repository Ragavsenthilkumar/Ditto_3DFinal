"""Verify Ditto3D TripoSR environment, checkpoint status, and GLB export."""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# pyrefly: ignore[missing-import]
from app.models.loader import get_model_loa
der  # noqa: E402


def main() -> None:
    loader = get_model_loader()
    status = loader.get_status()

    print("=" * 64)
    print("Ditto3D Model & Hardware Verification")
    print("=" * 64)
    print(f"Python:            {status.python_version}")
    print(f"PyTorch installed: {status.torch_installed} ({status.torch_version})")
    print(f"CUDA available:    {status.cuda_available}")
    print(f"GPU:               {status.gpu_name or 'None'}")
    print(f"Resolved device:   {status.resolved_device}")
    print(f"TripoSR repo:      {status.triposr_repo_available} ({status.triposr_repo_path})")
    print(f"Checkpoint status: {status.model_checkpoint_status}")
    print(f"TorchMCubes:       {status.torchmcubes_available}")
    print(f"rembg:             {status.rembg_available}")

    try:
        import trimesh

        box = trimesh.creation.box()
        glb = box.export(file_type="glb")
        print(f"Trimesh GLB check: OK ({len(glb)} bytes)")
    except Exception as exc:
        print(f"Trimesh GLB check: FAILED ({exc})")


if __name__ == "__main__":
    main()
