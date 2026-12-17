# ISAII Phase 7 — Global Shape and Colour Fidelity Forensic Report

## 1. Exact Root Causes Identified

1. **TripoSR Canonical Coordinate Frame / Orientation Mismatch:**
   - TripoSR generates meshes in a canonical camera-relative frame where `+X` is up, `+Y` is right, and `-Z` is front (verified from `third_party/TripoSR/tsr/utils.py` `get_spherical_cameras` / `get_ray_directions` and `SO(3)` determinant verification).
   - The earlier `[1, 2, 0]` coordinate permutation left reconstructed objects rotated relative to the viewer's `+Y` up / `+Z` front glTF coordinate frame, causing `spiderman`, `chair`, and `hamburger` to fail front-projection silhouette IoU (`0.36–0.45`) and aspect-ratio checks.
   - **Fix:** Applied the exact `SO(3)` rotation `[Y, X, -Z]` (`det = +1`, recorded as `coordinate_transform: "tsr_to_gltf_y_up_so3_yx_negz"`) in `backend/app/ml/gpu_inference_adapter.py`.

2. **Soft Alpha Fringe Halo Bleed in Foreground Conditioning:**
   - Soft `rembg` alpha fringes (`0 < alpha < 128`) blended against TripoSR's `0.5` neutral gray background introduced grey fringes around subject silhouettes, which TripoSR's triplane encoder propagated into grey surface artifacts/appendages around limbs and edges.
   - **Fix:** Hard-thresholded `alpha >= 128` prior to 50% neutral gray compositing in `backend/app/ml/gpu_inference_adapter.py` so only opaque foreground pixels contribute to conditioning.

3. **False Quality Acceptance ("Watertight = Pass"):**
   - Previously, validation only checked mesh topology, export reload, and global statistics, allowing geometrically rotated or colour-drifted models to pass.
   - **Fix:** Implemented category-agnostic projection-based QA (`backend/app/services/shape_color_qa.py`) and 7-dimension quality reporting in `backend/app/services/geometry_validation_service.py` (`geometry_quality`, `silhouette_quality`, `pose_and_orientation`, `colour_fidelity`, `surface_quality`, `texture_detail_preservation`, `export_validity`). If geometry, export, or any visual dimension (`silhouette_quality`, `pose_and_orientation`, `colour_fidelity`) fails, `overall_status` is set to `FAIL`.

---

## 2. Modified Common Modules (Category-Agnostic)

- [gpu_inference_adapter.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/ml/gpu_inference_adapter.py) — Hard-thresholded `alpha >= 128` before 50% gray compositing; replaced coordinate transform with `SO(3)` `[Y, X, -Z]` (`tsr_to_gltf_y_up_so3_yx_negz`).
- [shape_color_qa.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/shape_color_qa.py) — New category-agnostic `+Z` orthographic front projection renderer (`render_front_projection`) and QA evaluator (`evaluate_projection_qa`) computing `silhouette_iou`, `aspect_relative_error`, and visible foreground `mean_rgb_drift`.
- [schemas.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/core/schemas.py) — Added `quality_dimensions` dictionary to `MeshValidationReport`.
- [geometry_validation_service.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/geometry_validation_service.py) — Evaluated all 7 quality dimensions and enforced `overall_status = FAIL` on any critical geometry, export, or visual failure.
- [pipeline_orchestrator.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/pipeline_orchestrator.py) — Passed `source_rgba_path` and `is_linear_color0=False` to `GeometryValidationService.validate()` in Stage 16.
- [test_shape_color_qa.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/tests/test_shape_color_qa.py) — Added unit tests covering projection QA pass, pose/silhouette failure gating, and colour drift failure gating.

---

## 3. Controlled 4-Object Test Results (CUDA, `mc_resolution=128`)

All 4 objects were generated cleanly under `data/reports/phase7_controlled/` without modifying `apple_v16_52_fallback`, `apple_v16_64_rejected`, or earlier Phase 4 / Phase 6 artifacts.

| Object | Vertices | Faces | Duration (ms) | Peak VRAM (MB) | Silhouette IoU | Aspect Rel Err | Mean RGB Drift | 7-Dim Status | Overall Status |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| **Apple** | 18,130 | 36,256 | 33,751.43 | 2,586.92 | 0.9714 | 0.0040 | 3.56 | 7/7 PASS | `NEEDS_REVIEW` (no GT mesh) |
| **Spider-Man** | 10,245 | 20,494 | 20,845.28 | 2,586.92 | 0.7600 | 0.0082 | 34.95 | 7/7 PASS | `NEEDS_REVIEW` (no GT mesh) |
| **Chair** | 8,638 | 17,276 | 21,528.16 | 2,586.92 | 0.7546 | 0.0657 | 24.30 | 7/7 PASS | `NEEDS_REVIEW` (no GT mesh) |
| **Hamburger** | 13,980 | 27,960 | 22,248.50 | 2,586.92 | 0.7778 | 0.2485 | 19.54 | 6 PASS, `surface_quality=NEEDS_REVIEW` | `NEEDS_REVIEW` (no GT mesh) |

### Before / After Comparison Summary
- **Before (`[1, 2, 0]` permutation):** `spiderman`, `chair`, and `hamburger` were misoriented relative to `+Z` front / `+Y` up, resulting in front-projection silhouette IoUs of `0.36–0.45` (FAIL).
- **After (`SO(3)` `[Y, X, -Z]` + `alpha >= 128` threshold):** All four objects align upright with the source foreground silhouette (`silhouette_iou` `0.7546–0.9714`, `aspect_relative_error` `0.0040–0.2485`).
- **Colour Fidelity:**
  - `apple`: `source_fg_rgb_mean=[196.73, 39.0, 39.05]` vs `rendered_front_rgb_mean=[188.05, 37.02, 39.07]` (`mean_rgb_drift=3.56`).
  - `spiderman`: `source_fg_rgb_mean=[125.98, 48.22, 51.33]` vs `rendered_front_rgb_mean=[87.23, 81.65, 83.99]` (`mean_rgb_drift=34.95`).
  - `chair`: `source_fg_rgb_mean=[144.39, 130.2, 122.62]` vs `rendered_front_rgb_mean=[112.04, 107.37, 104.89]` (`mean_rgb_drift=24.30`).
  - `hamburger`: `source_fg_rgb_mean=[124.18, 85.04, 50.88]` vs `rendered_front_rgb_mean=[87.9, 77.45, 65.63]` (`mean_rgb_drift=19.54`).
- **Note on `overall_status = NEEDS_REVIEW`:** Because no ground-truth 3D reference scan exists for any of the four test objects, true 3D geometric accuracy (Chamfer, Hausdorff, point-to-surface error) remains unverified, so `overall_status` is conservatively `NEEDS_REVIEW` rather than `PASS`.

### Artifact Paths
- Summary JSON: [phase7_summary.json](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase7_controlled/phase7_summary.json)
- Apple: [apple_phase7.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase7_controlled/apple/apple_phase7.glb) | [apple_phase7_six_view_sheet.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase7_controlled/apple/views/apple_phase7_six_view_sheet.png)
- Spider-Man: [spiderman_phase7.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase7_controlled/spiderman/spiderman_phase7.glb) | [spiderman_phase7_six_view_sheet.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase7_controlled/spiderman/views/spiderman_phase7_six_view_sheet.png)
- Chair: [chair_phase7.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase7_controlled/chair/chair_phase7.glb) | [chair_phase7_six_view_sheet.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase7_controlled/chair/views/chair_phase7_six_view_sheet.png)
- Hamburger: [hamburger_phase7.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase7_controlled/hamburger/hamburger_phase7.glb) | [hamburger_phase7_six_view_sheet.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase7_controlled/hamburger/views/hamburger_phase7_six_view_sheet.png)

---

## 4. Evaluation of Better Pretrained Alternatives & 4 GB VRAM Constraints

Local hardware: **NVIDIA Quadro T2000 Max-Q (4.29 GB VRAM)** on Windows.

| Model / Workflow | Est. VRAM Required | Windows Compatibility | Mesh & Texture Quality | Local 4 GB Quadro T2000 Status |
|---|---|---|---|---|
| **TripoSR** (current, `mc_resolution=128`) | ~2.59 GB peak | Verified operational | Vertex-colored mesh; single-view hallucination on unseen back faces; coarse detail at 128 res | **Supported locally** (`14–34 s`) |
| **Hunyuan3D-2.1** (`tencent/Hunyuan3D-2.1`) | ~6.86 GB+ FP16 (shape DiT + VAE) | Requires `hy3dshape`, `transformers==4.46.0`, `diffusers==0.30.0` | Higher geometric fidelity + PBR texture synthesis | **Exceeds 4 GB VRAM** without heavy CPU offloading; suitable for Kaggle T4 (16 GB) |
| **SPAR3D / SF3D** | ~6–8 GB VRAM | Separate gated HF checkpoints; not installed locally | Fast point-cloud/mesh + UV texture | **Exceeds 4 GB VRAM** |
| **InstantMesh / Wonder3D / Era3D** | ~12–24 GB VRAM | Multi-view diffusion + LRM | Stronger multi-view consistency | **Exceeds 4 GB VRAM** |

### Recommended Higher-Fidelity Path
- **Local 4 GB GPU:** Keep TripoSR at `mc_resolution=128` as the stable local CUDA baseline.
- **Remote High-VRAM Offload (Kaggle T4 16 GB):** Use the existing `POST /api/reconstruction/ingest-external` endpoint with `kaggle/isaii_kaggle_gpu_inference.ipynb` for higher-resolution extraction (`256–384`) or `Hunyuan3D-2.1` PBR-textured inference.
- **Multi-View Reconstruction:** Adding multi-view image upload (front/back/side views) reduces single-view back-side hallucination (the primary cause of neutral-grey back faces on `apple` and muted limbs on `spiderman`) without requiring larger single-view generative diffusion models.

---

## 5. Remaining Hardware & Model Limitations

1. **Single-View Unseen-Side Hallucination:** TripoSR predicts neutral/muted colours on unseen back surfaces (observed on `apple` back face and `spiderman` limbs) because it only conditions on a single RGB view.
2. **4 GB VRAM Resolution Ceiling:** Marching-cubes extraction is capped at `mc_resolution=128` locally to stay safely within 4.29 GB VRAM (~2.59 GB peak observed). Fine surface details (e.g., fingers, thin webbing, burger bun texture) remain coarse at 128 resolution; `hamburger` also exhibited 29 adjacent face pairs with dihedral angle > 150°.
3. **No Ground-Truth 3D Scans:** Without reference 3D scans for the uploaded objects, 95% geometric accuracy cannot be claimed and `overall_status` remains `NEEDS_REVIEW`.
