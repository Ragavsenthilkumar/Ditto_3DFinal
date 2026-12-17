# Ditto3D Usage & API Guide

## Web Workflow

1. **Upload**: Navigate to `/generate`, drag and drop a JPG, JPEG, or PNG product image (or switch to **Batch Mode** for multiple images).
2. **Configure**: Optionally set a model name, toggle `rembg` background removal, or adjust Marching Cubes resolution (`128`, `256`, `320`) and chunk size (`2048`, `4096`, `8192`).
3. **Generate**: Click **Generate 3D Model**. Ditto3D polls `/api/generate/{job_id}/status` for real backend stages.
4. **Inspect & Download**: Once complete, `/results/{job_id}` opens the interactive Three.js GLB viewer where you can rotate, zoom, pan, toggle wireframe/grid, and download `model.glb` (or the batch ZIP + JSON report).

## REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Backend, Python, PyTorch, CUDA, GPU, and checkpoint status |
| `POST` | `/api/upload` | Upload and validate JPG/JPEG/PNG image |
| `GET` | `/api/upload/{upload_id}/preview` | Serve uploaded image preview |
| `POST` | `/api/generate` | Start single-image TripoSR reconstruction job |
| `GET` | `/api/generate/{job_id}/status` | Poll job status and processing stage |
| `GET` | `/api/generate/{job_id}/result` | Retrieve completed job metadata & mesh stats |
| `POST` | `/api/generate/batch` | Start batch reconstruction job |
| `GET` | `/api/generate/batch/{batch_id}/status` | Poll batch status and per-item results |
| `GET` | `/api/download/{job_id}` | Download generated `.glb` model |
| `GET` | `/api/download/batch/{batch_id}` | Download batch `.zip` archive |
| `GET` | `/api/download/batch/{batch_id}/report` | Download batch JSON generation report |
| `GET` | `/api/history` | List all generated models and workspace stats |
| `DELETE` | `/api/history/{job_id}` | Delete a generation and its stored files |
