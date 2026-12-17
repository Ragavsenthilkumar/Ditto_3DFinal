# ISAII Object-Conditioning Forensic Report

## 1. Root Cause

Every uploaded object generated an identical round sphere ("apple") because:

1. **Primary Root Cause (`ReconstructionService.run_inference`):** When `backend == "geometry_repair_only"` (the default mode selected in `ProjectWorkspacePage.tsx`), `ReconstructionService.run_inference()` **completely ignored `input_image_path`** and returned a hardcoded `trimesh.creation.icosphere(subdivisions=3, radius=0.5)` (`642` vertices, `1,280` faces, `23,756` bytes GLB). Rendered with the warm-gold/bronze studio shader in `ModelViewer3D.tsx`, this smooth sphere appeared as an apple/orb regardless of whether the user uploaded a chair, bottle, shoe, car, or mechanical equipment.
2. **Missing Input Enforcement (`PipelineOrchestrator.execute_job`):** Stage 1 (`input_image_ingestion`) allowed jobs to proceed with `image_artifact_id = None` and did not hash, log, or verify the conditioning image passed to Stage 5 (`3d_reconstruction_inference`). Additionally, Stage 5 passed the white-background JPEG/PNG (`white_path`) rather than the alpha-segmented RGBA cutout (`rgba_path`).
3. **Silent Frontend Sample Fallback (`ModelViewer3D.tsx`) & Stale State (`ProjectWorkspacePage.tsx`):**
   - When `GLTFLoader` or `PLYLoader` encountered a load error on `modelUrl`, `ModelViewer3D.tsx` called `loadSampleFallback()`, silently displaying a built-in illustrative sample geometry instead of an explicit error state.
   - `ProjectWorkspacePage.tsx` allowed starting reconstruction without an uploaded photo, did not clear previous `jobStatus` / `jobError` / `promoteFeedback` when a new photo was uploaded, and did not key or cache-bust `<ModelViewer3D />` by `candidate_id`.
   - `/api/mesh/{mesh_id}/preview` and `/api/artifacts/{artifact_id}/download` lacked `Cache-Control: no-store, max-age=0` headers.

---

## 2. Evidence

- `data/meshes/cand_81a764077e.glb` (`23,756` bytes) and `data/meshes/src_job_aaebe95459_raw.glb` (`23,756` bytes) were identical `icosphere(subdivisions=3, radius=0.5)` exports.
- `backend/app/services/reconstruction_service.py` (pre-fix lines 30–40) unconditionally returned `trimesh.creation.icosphere(subdivisions=3, radius=0.5)` without reading `input_image_path`.
- `frontend/src/pages/ProjectWorkspacePage.tsx` (pre-fix line 78) initialized `backendMode` to `'geometry_repair_only'`.
- `frontend/src/components/ModelViewer3D.tsx` (pre-fix lines 465, 498) called `loadSampleFallback()` inside loader error callbacks.

---

## 3. Hardcoded References & Fallbacks Discovered

| Location | Reference / Behavior | Resolution |
|---|---|---|
| `backend/app/services/reconstruction_service.py:35` | `trimesh.creation.icosphere(subdivisions=3, radius=0.5)` | Replaced with `reconstruct_from_silhouette_cpu()` conditioned on uploaded RGBA image |
| `backend/app/storage/artifact_manager.py:57–112` | `apple_v16_52_fallback` and `apple_v16_64_rejected` | **Preserved** (historical notebook baseline & rejected candidate registry entries; never returned as new reconstruction output) |
| `frontend/src/components/ModelViewer3D.tsx:465, 498` | `loadSampleFallback()` on `PLYLoader`/`GLTFLoader` error | Removed from error handlers; replaced with `clearMountedModel()` + explicit error UI |
| `frontend/src/data/showcaseSamples.ts` | Illustrative landing-page showcase samples | Scoped strictly to Landing/Showcase pages where `modelUrl` is intentionally omitted |

---

## 4. Upload-to-Inference Data Flow (Fixed)

1. **Frontend Selection & Preview (`ProjectWorkspacePage.tsx`):** User selects file -> clears previous `jobStatus`, `jobError`, `promoteFeedback` -> `URL.createObjectURL(file)` preview -> `POST /api/projects/{project_id}/upload-image` (`FormData` field `file`).
2. **Backend Ingestion (`PipelineOrchestrator` Stage 1):** Verifies `image_artifact_id` exists (fails explicitly if missing), computes `SHA-256`, file size, and logs `job_id`, `original_filename`, `file_size`, `sha256`, and `actual_path`.
3. **Validation & Segmentation (Stages 2–4):** Validates dimensions/mode -> `SegmentationService.normalize_rgba_square` produces `1024×1024` isolated `rgba_path` in `data/temp/{job_id}/`.
4. **Conditioning & Inference (Stage 5):** `prepare_conditioning_image(rgba_path)` verifies `(1, 3, 1024, 1024)` float32 NCHW tensor, logs `conditioning_sha256` and `tensor_shape`, and runs `ReconstructionService.run_inference()`:
   - `geometry_repair_only` (CPU): runs `reconstruct_from_silhouette_cpu()` using foreground alpha mask, `scipy.ndimage.distance_transform_edt` medial-axis thickness, aspect-ratio grid, and sampled RGB vertex colors.
   - `triposr` / `hunyuan3d_v21` (GPU): verifies image conditioning and requires `torch` + `tsr`/`hy3dshape` + checkpoints (fails explicitly with `DependencyUnavailableError` if absent).
5. **Cleaning, Validation, Export & Isolation (Stages 6–17):** Exports to isolated `data/meshes/{job_id}/{candidate_id}.{glb,ply}`, reloads GLB for verification, registers immutable artifacts, and serves `/api/mesh/{mesh_id}/preview` with `Cache-Control: no-store, max-age=0`.
6. **Frontend Viewer (`ModelViewer3D.tsx`):** Keyed by `activeCandidate.candidate_id` with `?v={candidate_id}` cache-buster; disposes previous Three.js geometry and renders vertex colors or explicit error state.

---

## 5. Incorrect Code Locations & Files Modified

- `backend/app/services/reconstruction_service.py` — Removed hardcoded `icosphere`; added `compute_file_sha256`, `prepare_conditioning_image`, and `reconstruct_from_silhouette_cpu`.
- `backend/app/services/pipeline_orchestrator.py` — Added mandatory image check, per-job isolated directories (`temp_dir / job_id`, `generated_mesh_dir / job_id`), full SHA-256/tensor logging, and `rgba_path` conditioning handoff.
- `backend/app/api/routes/mesh.py` & `backend/app/api/routes/artifacts.py` — Added `Cache-Control: no-store, max-age=0` headers.
- `frontend/src/components/ModelViewer3D.tsx` — Removed `loadSampleFallback()` on `modelUrl` load errors; added `clearMountedModel()` and vertex-color material support.
- `frontend/src/pages/ProjectWorkspacePage.tsx` — Cleared stale job state on new upload, disabled creation without an uploaded photo, and keyed `<ModelViewer3D />` by `candidate_id`.
- `backend/tests/test_object_diversity.py` — Added missing-image failure test and 6-object diversity test suite.

---

## 6. Six-Object Diversity Test Results

Executed via `.\.venv\Scripts\python.exe -m pytest -v backend/tests` (**17 passed, 0 failed in 11.45s**):

| Category | Input File | Input SHA-256 (prefix) | Job ID | Tensor Shape | Vertices | Faces | Bounding Box `[X, Y, Z]` | Components | Watertight |
|---|---|---|---|---|---|---|---|---|---|
| **Apple** | `apple.png` | `8ac46e7600ff95e6` | `job_04c9a18750` | `[1, 3, 1024, 1024]` | `6,008` | `12,012` | `[1.311, 1.578, 0.480]` | `1` | `True` |
| **Chair** | `chair.png` | `000a0f030bba1741` | `job_393bdbb751` | `[1, 3, 1024, 1024]` | `2,462` | `4,920` | `[0.933, 1.578, 0.480]` | `1` | `True` |
| **Water bottle** | `water_bottle.png` | `9b76181bef984da6` | `job_d1c25b41f3` | `[1, 3, 1024, 1024]` | `2,864` | `5,724` | `[0.444, 1.578, 0.480]` | `1` | `True` |
| **Shoe** | `shoe.png` | `16c320c85f38f704` | `job_cd0352cb97` | `[1, 3, 1024, 1024]` | `4,094` | `8,184` | `[1.578, 0.822, 0.480]` | `1` | `True` |
| **Car** | `car.png` | `1c8d087eef98e4b9` | `job_f6b4abaf4c` | `[1, 3, 1024, 1024]` | `3,646` | `7,288` | `[1.578, 0.778, 0.480]` | `1` | `True` |
| **Mechanical equipment** | `mechanical_equipment.png` | `173e13e519794e01` | `job_dc996f51ee` | `[1, 3, 1024, 1024]` | `5,872` | `11,740` | `[1.578, 1.578, 0.480]` | `1` | `True` |

---

## 7. Remaining Limitations

1. **CPU Silhouette Mode vs. Full Neural 3D Synthesis:** Because this Windows host has no CUDA GPU (`cuda_available: false`) and `TripoSR` / `Hunyuan3D-2.1` weights are not installed locally, CPU-mode reconstruction uses `reconstruct_from_silhouette_cpu` (single-view medial-axis depth extrusion, symmetric in `±Z`). Full multi-view 3D back-side hallucination requires running `triposr` or `hunyuan3d_v21` on a CUDA GPU worker.
2. **No Ground-Truth 3D Reference Scan:** True 3D geometric accuracy (e.g., 95% accuracy) cannot be claimed without a ground-truth 3D scan for each object.
3. **V16.52 & V16.64 Unchanged:** `apple_v16_52_fallback` (`approved_fallback`) and `apple_v16_64_rejected` (`rejected_candidate`) remain untouched in `ArtifactManager`.
