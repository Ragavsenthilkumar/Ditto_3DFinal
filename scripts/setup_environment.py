"""Ditto3D Environment Setup & Dependency Verification Script.

Preserves existing CUDA PyTorch installations, enforces pinned NumPy/Numba
constraints to avoid rembg/SciPy breakage, and builds TorchMCubes from the
verified commit (3aef8afa5f21b113afc4f4ea148baee850cbd472) if missing.
"""

from __future__ import annotations

import importlib
import importlib.metadata as metadata
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT / "backend"
TRIPOSR_DIR = BACKEND_DIR / "third_party" / "TripoSR"
TORCHMCUBES_COMMIT = "3aef8afa5f21b113afc4f4ea148baee850cbd472"


def run_pip(args: list[str]) -> None:
    cmd = [sys.executable, "-m", "pip", *args]
    print(f"$ {' '.join(cmd)}")
    res = subprocess.run(cmd, check=False)
    if res.returncode != 0:
        raise RuntimeError(f"pip command failed with exit code {res.returncode}")


def check_torch() -> None:
    try:
        import torch

        print(f"[OK] PyTorch {torch.__version__} | CUDA available: {torch.cuda.is_available()}")
        if torch.cuda.is_available():
            print(f"     GPU: {torch.cuda.get_device_name(0)}")
    except ImportError:
        print("[INFO] PyTorch is not installed.")
        print("       Install CUDA PyTorch first from https://pytorch.org/get-started/locally/")
        print("       Example: pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124")


def check_triposr_repo() -> None:
    if (TRIPOSR_DIR / "run.py").is_file():
        print(f"[OK] TripoSR repository present at {TRIPOSR_DIR}")
        return
    print(f"[INFO] Cloning TripoSR into {TRIPOSR_DIR}...")
    TRIPOSR_DIR.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["git", "clone", "--depth", "1", "https://github.com/VAST-AI-Research/TripoSR.git", str(TRIPOSR_DIR)],
        check=True,
    )


def install_backend_requirements() -> None:
    req_file = BACKEND_DIR / "requirements.txt"
    print("\n[1] Installing pinned Ditto3D backend requirements...")
    run_pip(["install", "-r", str(req_file)])

    # Guard against accidental NumPy/Numba drift caused by transitive resolvers
    expected = {"numpy": "2.1.3", "llvmlite": "0.44.0", "numba": "0.61.2"}
    needs_repair = False
    for pkg, ver in expected.items():
        try:
            installed = metadata.version(pkg)
            if installed != ver:
                print(f"[WARN] {pkg}=={installed} detected (expected {ver})")
                needs_repair = True
        except metadata.PackageNotFoundError:
            needs_repair = True

    if needs_repair:
        print("[FIX] Re-applying verified NumPy/llvmlite/Numba pins...")
        run_pip([
            "install", "--force-reinstall", "--no-deps", "--no-cache-dir",
            "numpy==2.1.3", "llvmlite==0.44.0", "numba==0.61.2",
        ])


def install_torchmcubes() -> None:
    try:
        import torchmcubes  # noqa: F401

        print("[OK] torchmcubes already installed.")
        return
    except ImportError:
        pass

    print(f"\n[2] Installing torchmcubes @ {TORCHMCUBES_COMMIT}...")
    run_pip([
        "install", "--no-build-isolation", "--no-deps",
        f"git+https://github.com/tatsy/torchmcubes.git@{TORCHMCUBES_COMMIT}",
    ])


def verify_imports() -> None:
    print("\n[3] Verifying critical imports...")
    modules = [
        "fastapi", "uvicorn", "numpy", "scipy", "numba", "llvmlite",
        "transformers", "huggingface_hub", "omegaconf", "einops",
        "trimesh", "rembg", "onnxruntime", "xatlas", "PIL", "torchmcubes",
    ]
    failed = []
    for mod in modules:
        try:
            importlib.import_module(mod)
            print(f"  [OK] {mod}")
        except Exception as exc:
            print(f"  [FAIL] {mod}: {exc}")
            failed.append(mod)

    if failed:
        print("\n[ACTION REQUIRED] Some modules failed to import:", ", ".join(failed))
        print("If packages were just upgraded, restart your Python/terminal session and re-run.")
    else:
        print("\n[READY] All Ditto3D backend dependencies verified.")


def main() -> None:
    print("=" * 64)
    print("Ditto3D Environment Setup")
    print("=" * 64)
    check_torch()
    check_triposr_repo()
    install_backend_requirements()
    install_torchmcubes()
    verify_imports()


if __name__ == "__main__":
    main()
