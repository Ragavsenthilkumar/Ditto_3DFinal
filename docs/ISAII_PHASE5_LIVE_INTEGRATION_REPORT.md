# ISAII Phase 5 — Live Frontend Integration & Generation Acceptance Report

**Test Environment:**
- Frontend: `http://127.0.0.1:5173/` (Vite + React + Three.js, tested via headless Microsoft Edge Playwright with WebGL)
- Backend: `http://127.0.0.1:8000/` (FastAPI + Uvicorn, `cuda:0` on `NVIDIA Quadro T2000 with Max-Q Design`)
- Checkpoint: `stabilityai/TripoSR` (`C:\Users\G\.cache\huggingface\hub\models--stabilityai--TripoSR\snapshots\5b521936b01fbe1890f6f9baed0254ab6351c04a\model.ckpt`)

---

## 1. Live UI Flow A — Spider-Man (`proj_7776e42d7e_d33aa05d.jpg`)

- **Project ID:** `proj_ca258f0530` (`SpiderMan Live Phase5`)
- **Frontend Upload & Progress:** File uploaded through `/studio/create` -> `/studio/projects/proj_ca258f0530`; 17-stage progress reached `100%` (`Your 3D Model Is Ready`).
- **Segmentation:** `rembg` (`u2net`) + largest-component filtering -> `1024×1024` RGBA (`conditioning_sha256: 6be9c6563732598d...`, `source_upload_sha256: 6c9050972afdf489...`).
- **CUDA Inference:** `mode: neural_triposr`, `inference_device: cuda:0`, `autocast_fp16: True`, `mc_resolution: 128`, `peak_gpu_memory_mb: 2,586.92`, `inference_duration_ms: 29,486.46` (`29.49 s`).
- **Generated GLB:** [cand_job_b2ae1eaa0f_600201.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/meshes/job_b2ae1eaa0f/cand_job_b2ae1eaa0f_600201.glb) (`10,365` vertices, `20,738` faces, `1` connected component, `watertight: True`, `glb_reload_valid: True`).
- **Viewer Confirmation:** Rendered in Three.js canvas with `Neural 3D Reconstruction` and `Your 3D Model` badges; rotated cleanly via mouse drag:
  - [spidey_live_viewer_before_rotate.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase5_live_ui/spidey_live_viewer_before_rotate.png)
  - [spidey_live_viewer_after_rotate.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase5_live_ui/spidey_live_viewer_after_rotate.png)

---

## 2. Live UI Flow B — Chair (`third_party/TripoSR/examples/chair.png`)

- **Project ID:** `proj_4ec3d4cb48` (`Chair Live Phase5`)
- **Segmentation:** `rembg` (`u2net`) + largest-component filtering -> `1024×1024` RGBA (`conditioning_sha256: 9aa2e7b354fcd551...`, `source_upload_sha256: 2503c12a74419d91...`).
- **CUDA Inference:** `mode: neural_triposr`, `inference_device: cuda:0`, `autocast_fp16: True`, `mc_resolution: 128`, `peak_gpu_memory_mb: 2,597.41`, `inference_duration_ms: 10,334.19` (`10.33 s`).
- **Generated GLB:** [cand_job_9ab8330fcc_c90f8e.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/meshes/job_9ab8330fcc/cand_job_9ab8330fcc_c90f8e.glb) (`8,730` vertices, `17,460` faces, `1` connected component, `watertight: True`, `glb_reload_valid: True`).
- **Viewer Confirmation:** [chair_live_viewer_before_rotate.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase5_live_ui/chair_live_viewer_before_rotate.png)

---

## 3. Two-Object Scene Composition (`/studio/combine`)

- **Scene Artifact:** [scene_79858fc024.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/scenes/scene_79858fc024.glb) (`765,900` bytes, `art_ca7eaa592ea9`)
- **Live UI Screenshot:** [combined_scene_live.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase5_live_ui/combined_scene_live.png)
- **Reload Verification:** Confirmed `node_count: 2` with separate preserved nodes and vertex colors:
  - `Object 1` (`SpiderMan Live Phase5`): `10,365` vertices, `20,738` faces, `has_vertex_colors: True`
  - `Object 2` (`Chair Live Phase5`): `8,730` vertices, `17,460` faces, `has_vertex_colors: True`

---

## 4. Remaining Limitations
- `mc_resolution=128` (required for `4.29 GB` VRAM stability) produces mild surface quantization on thin features.
- TripoSR outputs its canonical rotated coordinate frame, so objects appear tilted in default Y-up views unless rotated by the user or scene transform.
- No ground-truth 3D scan exists for either object, so reference-based geometric accuracy remains unverified.
- Phase 4 validated artifacts (`chair_triposr_128.glb`, `spidey_v2_triposr_128.glb`, `scene_263140d94e.glb`) and historical `V16.52` / `V16.64` entries remain untouched.
