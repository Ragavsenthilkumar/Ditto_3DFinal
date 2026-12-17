# ISAII Backend API & Frontend Integration Guide

Full machine-readable OpenAPI 3.1 schema: [openapi.json](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/docs/openapi.json).

---

## Endpoints Summary

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Service status and CPU/CUDA hardware detection |
| `POST` | `/api/projects` | Create a new reconstruction project |
| `GET` | `/api/projects` | List all projects |
| `GET` | `/api/projects/{project_id}` | Get project details and candidate IDs |
| `POST` | `/api/projects/{project_id}/upload-image` | Upload source image (stored as immutable artifact) |
| `POST` | `/api/reconstruction` | Enqueue 17-stage background reconstruction job (`202 Accepted`) |
| `GET` | `/api/reconstruction/{job_id}` | Get full job record |
| `GET` | `/api/reconstruction/{job_id}/status` | Poll stage-by-stage progress (`0–100%`) and durations |
| `GET` | `/api/mesh/candidates` | List mesh candidates (`V16.52` fallback, `V16.64` rejected, etc.) |
| `GET` | `/api/mesh/{mesh_id}/metadata` | Get candidate metadata and artifact paths |
| `GET` | `/api/mesh/{mesh_id}/validation` | Get machine-readable `MeshValidationReport` |
| `GET` | `/api/mesh/{mesh_id}/preview` | Stream GLB (`model/gltf-binary`) for Three.js / `<model-viewer>` |
| `POST` | `/api/mesh/{mesh_id}/promote` | Promote validated candidate (blocks `V16.64` / unvalidated) |
| `POST` | `/api/validation/inspect` | Upload any GLB/PLY mesh for standalone validation |
| `GET` | `/api/artifacts` | List registered artifacts |
| `GET` | `/api/artifacts/{artifact_id}` | Get artifact metadata |
| `GET` | `/api/artifacts/{artifact_id}/download` | Download GLB/PLY/PNG artifact |
| `POST` | `/api/scenes/compose` | Compose two or more objects into a validated non-destructive GLB scene |

---

## Frontend Integration Flow

1. **Create & Upload:** `POST /api/projects` -> `POST /api/projects/{project_id}/upload-image`.
2. **Start Job:** `POST /api/reconstruction` (non-blocking; returns `job_id`).
3. **Poll Progress:** Poll `GET /api/reconstruction/{job_id}/status` until `status === "completed"` or `"failed"`.
4. **Preview & Validate:** Load `GET /api/mesh/{result_candidate_id}/preview` in Three.js (`GLTFLoader`) or `<model-viewer>`, and display `GET /api/mesh/{result_candidate_id}/validation`.
5. **Two-Object Scene:** Call `POST /api/scenes/compose` with two `mesh_id` entries, positions, rotations, and scale normalization, then load `/api/artifacts/{glb_artifact_id}/download`.
6. **CORS:** Configured via `ISAII_ALLOWED_ORIGINS` in `.env` (defaults to `localhost:3000`, `localhost:5173`, `127.0.0.1:5173`).
