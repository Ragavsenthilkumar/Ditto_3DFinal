# Ditto3D — AI Image-to-3D Reconstruction Platform

**Turn Your Images Into 3D Models.**

Ditto3D is a full-stack AI Image-to-3D web application powered by **TripoSR**, **PyTorch**, **TorchMCubes**, **rembg**, **Trimesh**, **FastAPI**, and **React + Three.js**. It transforms single or batched 2D product images into validated, interactive GLB 3D models.

---

## Key Features

- **Genuine TripoSR Pipeline**: Extracted and modularized from the verified GPU reconstruction pipeline (`--device cuda:0`, `--chunk-size 4096`, `--mc-resolution 256`, `--foreground-ratio 0.85`, `--model-save-format glb`).
- **Single & Batch Reconstruction**: Upload one product image or a batch of images to generate individual GLBs, a combined ZIP archive, and a JSON generation report.
- **Interactive Browser 3D Viewer**: Inspect generated GLB meshes in real time with Three.js OrbitControls (rotate, zoom, pan, reset camera, grid toggle, wireframe toggle).
- **Geometry Validation**: Every generated GLB is validated with Trimesh for non-empty vertices/faces, winding consistency, and bounds.
- **Persistent Model History**: Browse, preview, download, or delete past generations.

---

## Quick Start

### 1. Backend Environment Setup

Ensure you have a CUDA-capable GPU (recommended) and PyTorch installed, then run:

```bash
python scripts/setup_environment.py
python scripts/download_model.py
python scripts/verify_model.py
```

Copy `backend/.env.example` to `backend/.env` if you want to customize `DITTO3D_DEVICE`, `DITTO3D_MODEL_DIR`, or `DITTO3D_STORAGE_DIR`.

### 2. Frontend Setup

```bash
cd frontend
npm install
```

### 3. Run Ditto3D

Start both servers from the project root:

```bash
python start.py
```

Or run them in separate terminals:

```bash
# Terminal 1 — Backend
cd backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Frontend
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Documentation

- [Architecture Overview](docs/architecture.md)
- [Installation & GPU Setup](docs/installation.md)
- [Usage & API Guide](docs/usage.md)

---

## Attribution

Ditto3D uses [TripoSR](https://github.com/VAST-AI-Research/TripoSR) (MIT License) by Stability AI and Tripo AI (`VAST-AI-Research/TripoSR`). Pretrained model weights are loaded from `stabilityai/TripoSR` on Hugging Face.
