# ISAII Phase 6 — Global Colour Fidelity & 3D Surface Quality Report

---

## 1. Root Causes Identified (Common Pipeline Level)

1. **Double-Gamma Conversion on GLB `COLOR_0` (`ExportService`):** TripoSR's NeRF renderer (`sigmoid(features)`) outputs sRGB-encoded vertex colours, which `trimesh.export(..., file_type="glb")` wrote raw as `COLOR_0` (`VEC4 UNSIGNED_BYTE`). Because the **glTF 2.0 specification** defines `COLOR_0` in **linear** colour space, Three.js `GLTFLoader` treated the sRGB bytes as linear and applied a second gamma lift on output (`SRGBColorSpace`), washing out reds/blues/greens/darks into pale salmon/grey.
2. **Missing EXIF/ICC Normalization (`SegmentationService` & `GPUInferenceAdapter`):** Images were opened without `ImageOps.exif_transpose()` or `PIL.ImageCms.profileToProfile()` conversion from embedded ICC profiles to sRGB.
3. **Coloured Viewer Lighting & Missing Output ColorSpace (`ModelViewer3D.tsx`):** `renderer.outputColorSpace` was not explicitly set to `THREE.SRGBColorSpace`, `ACESFilmicToneMapping` at `1.12` exposure desaturated midtones, and the default `'warm-gold'` lighting (`#F4D9A0` key at `2.35`, `#C8792C` orange fill at `1.05`) tinted all objects amber/orange.
4. **Marching-Cubes Surface Stair-Stepping (`MeshCleaningService`):** At `mc_resolution=128` (required for `4.29 GB` VRAM stability), raw marching cubes produced blocky facets.

---

## 2. Files Modified (Shared, Category-Agnostic Implementation)

- [color_management.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/color_management.py) *(new)* — Shared `load_image_srgb` (EXIF + ICC->sRGB), exact IEC 61966-2-1 `srgb_to_linear` / `linear_to_srgb`, `srgb_uint8_to_linear_uint8` / `linear_uint8_to_srgb_uint8`, and `compute_image_color_stats` / `compute_vertex_color_stats`.
- [segmentation_service.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/segmentation_service.py) — Uses `load_image_srgb()` and records `icc_and_exif`, `original_color_stats`, and `processed_color_stats`.
- [gpu_inference_adapter.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/ml/gpu_inference_adapter.py) — Uses `load_image_srgb()` before neutral 50% gray alpha compositing.
- [mesh_cleaning_service.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/mesh_cleaning_service.py) — Added volume-preserving `apply_taubin_smoothing(..., iterations=6, lamb=0.35, mu=-0.36)` preserving `vertex_colors` and recomputing smooth normals.
- [export_service.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/export_service.py) — Converts sRGB `vertex_colors` -> glTF 2.0 linear `COLOR_0` on GLB export and verifies `linear -> sRGB` round-trip (`mean_diff <= 3.0`) on GLB reload.
- [ModelViewer3D.tsx](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/frontend/src/components/ModelViewer3D.tsx) — Explicitly sets `renderer.outputColorSpace = THREE.SRGBColorSpace`, `THREE.NeutralToneMapping` (`exposure = 1.0`), neutral balanced studio lights (`#FFFFFF` / `#F4F6FA`), and white dielectric material (`metalness = 0.0, roughness = 0.78`) when `vertexColors` is active.
- [test_color_fidelity.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/tests/test_color_fidelity.py) *(new)* — 8 automated colour-fidelity, ICC/EXIF, Taubin smoothing, and GLB round-trip tests.

---

## 3. Real Image-to-GLB A/B Test Results (`TripoSR` on `cuda:0`)

Summary from [phase6_ab_summary.json](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase6_ab_tests/phase6_ab_summary.json):

| Object | Processed Image RGB Mean | Legacy A Effective sRGB Mean (Double Gamma) | Corrected B Reloaded sRGB Mean | B Vertices / Faces | Watertight | GLB Reload Valid | Peak VRAM / Time |
|---|---|---|---|---|---|---|---|
| **Apple** | `[194.64, 39.06, 38.89]` | `[203.97, 132.72, 137.57]` | **`[156.65, 70.94, 73.73]`** | `17,482` / `34,960` | `True` | `True` | `2,586.92 MB` / `33.60 s` |
| **Spider-Man** | `[124.55, 48.36, 51.32]` | `[165.38, 153.66, 155.77]` | **`[106.31, 93.29, 94.82]`** | `10,365` / `20,738` | `True` | `True` | `2,586.92 MB` / `14.59 s` |
| **Chair** | `[142.57, 128.50, 121.00]` | `[188.09, 183.38, 180.40]` | **`[132.80, 126.78, 123.05]`** | `8,730` / `17,460` | `True` | `True` | `2,586.92 MB` / `17.08 s` |
| **Hamburger** | `[123.37, 84.70, 50.82]` | `[179.22, 168.36, 154.31]` | **`[124.54, 110.67, 97.63]`** | `14,026` / `28,052` | `True` | `True` | `2,586.92 MB` / `17.08 s` |

- **Visual A/B Sheets:** [apple_A](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase6_ab_tests/apple/views_A/apple_A_legacy_six_view_sheet.png) vs [apple_B](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase6_ab_tests/apple/views_B/apple_B_corrected_six_view_sheet.png), [hamburger_B](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase6_ab_tests/hamburger/views_B/hamburger_B_corrected_six_view_sheet.png).
- **Live Browser Viewer Screenshot:** [apple_live_viewer.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase6_ab_tests/apple_live_viewer.png).

---

## 4. Verification Summary
- **PyTorch / CUDA Check:** `2.10.0+cu128`, `CUDA: True`, `Quadro T2000`.
- **Backend Tests (`.\.venv\Scripts\python.exe -m pytest -v backend/tests`):** **28 passed, 0 failed in 59.96s**.
- **Frontend Build (`npm --prefix frontend run build`):** `tsc -b && vite build` passed in `4.70s`.
- **Limitation:** TripoSR's 3D triplane predicts unseen back-side colours as neutral grey (`~127`), which shifts whole-mesh mean RGB slightly toward grey relative to the front-only source image; no ground-truth 3D scans exist for reference-based colour/geometry accuracy claims.
