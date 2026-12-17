# ISAII Pre-Evaluation Readiness Report

## 1. Executive Summary

The ISAII / Ditto3D reconstruction system has been upgraded so that **neural image-to-3D inference (`hunyuan3d_v21` / `triposr`) is the primary reconstruction engine**, backed by a dedicated GPU inference adapter, a reproducible Kaggle GPU notebook, and a Kaggle-to-local GLB ingestion API (`POST /api/reconstruction/ingest-external`).

The CPU silhouette-depth path (`geometry_repair_only`) is **explicitly labelled as a limited CPU silhouette fallback** (`is_neural_reconstruction: false`), and is never presented as full 3D neural reconstruction. When neural inference is requested on a CPU-only host without `torch`/`tsr`/`hy3dshape` or checkpoints, the backend fails explicitly with `DependencyUnavailableError` (`503`) rather than silently substituting an apple, sphere, or sample mesh.

---

## 2. Implemented Deliverables

| Deliverable | Path | Status |
|---|---|---|
| **GPU Inference Adapter** | `backend/app/ml/gpu_inference_adapter.py` | Implemented (`TripoSR` & `Hunyuan3D-2.1`, preserves `pipe.to(device)` in-place fix from Cell 517, records SHA-256, dimensions, tensor shape, model/checkpoint version, device, duration) |
| **Updated Reconstruction Service** | `backend/app/services/reconstruction_service.py` | Updated (primary `hunyuan3d_v21` / `triposr` neural dispatch; explicit `limited_cpu_silhouette_fallback` label for `geometry_repair_only`) |
| **Kaggle-to-Local Ingestion API** | `backend/app/api/routes/reconstruction.py`, `backend/app/services/pipeline_orchestrator.py` | Implemented (`POST /api/reconstruction/ingest-external` validates GLB reload, runs `GeometryValidationService`, registers immutable GLB/PLY artifacts & active candidate) |
| **Kaggle GPU Inference Notebook** | `kaggle/isaii_kaggle_gpu_inference.ipynb` | Created (verifies CUDA/VRAM, installs pinned deps, loads `tencent/Hunyuan3D-2.1`, runs inference, validates GLB reload, uploads to local backend) |
| **Frontend Reconstruction Status** | `frontend/src/pages/ProjectWorkspacePage.tsx`, `frontend/src/utils/friendlyText.ts` | Updated (defaults to `hunyuan3d_v21`, labels `geometry_repair_only` as *Limited CPU Silhouette Fallback*, displays *Neural 3D Reconstruction* vs *Limited CPU Fallback* badge) |
| **Automated Tests** | `backend/tests/test_gpu_adapter_and_ingest.py`, `test_object_diversity.py`, `test_api.py`, `test_geometry.py`, `test_topology.py`, `test_validation.py` | **19 passed, 0 failed in 11.72s** |
| **Preserved Historical Baselines** | `backend/app/storage/artifact_manager.py` | `apple_v16_52_fallback` (`approved_fallback`) and `apple_v16_64_rejected` (`rejected_candidate`) unchanged |

---

## 3. Automated Test & Build Verification

- **Backend (`.\.venv\Scripts\python.exe -m pytest -v backend/tests`):** **19 passed, 0 failed** in `11.72s`.
  - Verifies `hunyuan3d_v21` and `triposr` raise `DependencyUnavailableError` when GPU/packages are absent (never falling back to icosphere/apple).
  - Verifies `POST /api/reconstruction/ingest-external` ingests an external GPU GLB, verifies reload integrity, records `model_version`, `checkpoint_version`, `inference_device`, `inference_duration_ms`, and `source_upload_sha256`, and serves `/api/mesh/{id}/preview`.
  - Verifies 6-category silhouette-conditioned CPU fallback produces 6 distinct SHA-256s, job IDs, and aspect-appropriate watertight meshes.
- **Frontend (`npm --prefix frontend run build`):** `tsc -b && vite build` passed in `2.25s`.

---

## 4. Honest Production-Readiness Assessment & Remaining Blockers

1. **Real-Image Neural GPU Inference Not Yet Executed Locally:**
   - This Windows host reports `cuda_available: false`, `gpu_count: 0`, and lacks `torch`, `tsr`, `hy3dshape`, and local model checkpoints.
   - Therefore, **real-photograph 6-object neural inference (Apple, Chair, Water bottle, Shoe, Car, Mechanical equipment) and multi-angle visual inspection of neural GLBs must be executed on Kaggle GPU** using `kaggle/isaii_kaggle_gpu_inference.ipynb` and transferred to the local backend via `POST /api/reconstruction/ingest-external`.
2. **Ground-Truth 3D Metrics Unverified:**
   - No ground-truth 3D reference scans exist for the 6 test categories; symmetric Chamfer distance, point-to-surface mean/P95 error, normal consistency, dimensional deviation, and Hausdorff distance against ground truth remain **unverified** until reference meshes are supplied.
3. **Apple V16.52 Transition Folds:**
   - `apple_v16_52_fallback` remains the approved fallback; `apple_v16_64_rejected` remains rejected.
