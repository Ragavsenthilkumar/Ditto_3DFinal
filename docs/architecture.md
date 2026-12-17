# Ditto3D Architecture

## Overview

Ditto3D separates the AI reconstruction engine, FastAPI web backend, and React + Three.js frontend into clean, modular layers:

```text
Frontend (React + TypeScript + Vite + Three.js)
   │  REST / JSON / Multipart Upload / Binary GLB & ZIP
   ▼
FastAPI Backend (backend/app/)
   ├── api/        HTTP route handlers (health, upload, generation, downloads, history)
   ├── core/       Settings (.env), storage path sanitization, DI providers
   ├── models/     TripoSRModelLoader & TripoSREngine (GPU-locked inference)
   ├── services/   ImageService, ReconstructionService, MeshService, ArchiveService, JobService, HistoryService
   ├── schemas/    Pydantic request/response models
   └── utils/      Validators, file helpers, structured logging
   │
   ▼
TripoSR Upstream Source (backend/third_party/TripoSR/)
   └── run.py + tsr/ (preserved upstream implementation & LICENSE)
```

## Concurrency & GPU Safety

- Long-running reconstructions execute in a background `ThreadPoolExecutor` so FastAPI endpoints remain responsive.
- `TripoSREngine` guards GPU execution with a `threading.Lock` (`_INFERENCE_LOCK`) to prevent concurrent jobs from exhausting VRAM.
- Duplicate job submissions for an active `upload_id` are rejected with HTTP `409 Conflict`.

## Storage Layout

```text
storage/
├── uploads/{upload_id}/       Validated input images
├── generated/{job_id}/        model.glb, metadata.json, generation.log
├── archives/                  Ditto3D_{batch_id}.zip
└── reports/                   Ditto3D_report_{batch_id}.json
```
