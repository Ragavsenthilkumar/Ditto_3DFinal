# Ditto3D Installation & GPU Configuration

## Prerequisites

- **Python**: 3.10 – 3.13 (verified on Python 3.13.16 with PyTorch 2.11.0+cu130)
- **Node.js**: 18+ and npm
- **Git**: Required for cloning TripoSR and building `torchmcubes`
- **GPU**: NVIDIA CUDA-capable GPU (e.g., Tesla T4, RTX series, Quadro T2000) with matching CUDA Toolkit/C++ compiler for `torchmcubes`

## Step 1: Install PyTorch with CUDA

Install PyTorch **before** running `setup_environment.py` so your CUDA build is preserved:

```bash
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124
```

## Step 2: Install Pinned Backend Dependencies

```bash
python scripts/setup_environment.py
```

### Important Dependency Compatibility Note

Unrestricted `pip install rembg` can upgrade `numpy` and `numba` to versions that break `rembg`/`pymatting`/`scipy`. `backend/requirements.txt` and `setup_environment.py` pin:
- `numpy==2.1.3`
- `numba==0.61.2`
- `llvmlite==0.44.0`
- `transformers==4.46.0`
- `torchmcubes` @ `3aef8afa5f21b113afc4f4ea148baee850cbd472`

If you ever need to repair `numpy`/`numba` manually:

```bash
pip install --force-reinstall --no-deps --no-cache-dir numpy==2.1.3 llvmlite==0.44.0 numba==0.61.2
```

## Step 3: Download Pretrained Weights

```bash
python scripts/download_model.py
```

This downloads `config.yaml` and `model.ckpt` from `stabilityai/TripoSR` into `backend/weights/TripoSR/` and skips files that already exist.

## Step 4: Verify Setup

```bash
python scripts/verify_model.py
```

## Step 5: Install Frontend Dependencies

```bash
cd frontend
npm install
```
