# ISAII Phase 4 — Segmentation & Reconstruction Quality Fix Report

---

## 1. Root Cause of the Low-Quality Spider-Man Output
The previous reconstruction (`apple_b_triposr_128.glb`) failed visual QA because `SegmentationService.normalize_rgba_square` fell back to a border-color median threshold (`diff > 25.0`), which failed on the textured wood table + white paper + hand/pencil in [proj_7776e42d7e_d33aa05d.jpg](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/inputs/proj_7776e42d7e_d33aa05d.jpg) (`597×335`). That produced a full-frame `object_bbox = [0, 0, 597, 335]` (`100%` of the frame), causing TripoSR to reconstruct the paper backing board alongside 8 disconnected components.

---

## 2. Implemented Fixes

1. **Reliable Foreground Segmentation & Mask QA ([segmentation_service.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/segmentation_service.py), [dependencies.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/dependencies.py)):**
   - Integrated `rembg` (`u2net` session, cached once with `U2NET_HOME` set to `data/checkpoints/rembg`).
   - Added `scipy.ndimage.label` connected-component filtering on the alpha mask to keep only the largest foreground subject (`34,864` pixels) and strip the disconnected hand/pencil (`1,212`, `246`, ... pixels).
   - Saved original image, binary mask (`spidey_v2_mask.png`), isolated RGBA (`spidey_v2_rgba.png`), and white-bg (`spidey_v2_white.png`) separately.
   - Updated `assess_segmentation_quality()` to reject empty masks (`< 2%`), over-filled masks (`> 70%`), and full-frame background leaks (`bbox_area_fraction > 0.92`).
2. **Automatic Quality Gates ([geometry_validation_service.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/geometry_validation_service.py), [pipeline_orchestrator.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/pipeline_orchestrator.py)):**
   - Pipeline Stage 4 (`segmentation_quality_assessment`) now fails explicitly if `quality_pass` is `False`.
   - `GeometryValidationService.validate()` now marks `overall_status = FAIL` when `connected_components > 3` or mesh proportions are implausible (`max_extent / min_extent > 8.0` or `min_extent <= 1e-4`), in addition to topology and normal-inversion gates.

---

## 3. Before vs. After Comparison (`proj_7776e42d7e_d33aa05d.jpg`)

| Metric | Before (`apple_b_triposr_128.glb`) | After (`spidey_v2_triposr_128.glb`) |
|---|---|---|
| **Segmentation Backend** | Border-color fallback | `rembg_u2net` + largest-component |
| **Input BBox** | `[0, 0, 597, 335]` (`100%` frame) | `[127, 13, 475, 288]` (`47.85%` frame) |
| **Backing Board / Hand** | Present as vertical slab | **Removed** |
| **Connected Components** | `8` (7 floaters) | **`1`** |
| **Vertices / Faces** | `15,727` / `31,438` | `10,365` / `20,738` |
| **Watertight / Winding** | `True` / `True` | `True` / `True` |
| **Dihedral `> 150°` Pairs** | `21` (`max 169.52°`) | **`2`** (`max 153.04°`) |
| **Peak GPU Memory / Time** | `2,586.92 MB` / `25.14 s` | `2,586.92 MB` / `35.45 s` |

- **Artifacts & Previews:**
  - Clean GLB: [spidey_v2_triposr_128.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/meshes/local_triposr_validation/spidey_v2_triposr_128.glb)
  - Six-View QA Sheet: [spidey_v2_six_view_sheet.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/visual_qa/spidey_v2_six_view_sheet.png)
  - QA Report: [spidey_v2_qa_report.json](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/visual_qa/spidey_v2_qa_report.json)
  - Updated Two-Object Scene (`Chair A` + `Spider-Man V2`): [scene_263140d94e.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/scenes/scene_263140d94e.glb), [two_object_scene_v2_report.json](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/visual_qa/two_object_scene_v2_report.json)

---

## 4. Verification & Remaining Limitations
- **Automated Tests (`.\.venv\Scripts\python.exe -m pytest -v backend/tests`):** **20 passed, 0 failed in 70.24s**.
- **Remaining Limitations:** `mc_resolution=128` (required for the `4.29 GB` Quadro T2000 Max-Q) introduces minor surface quantization on thin limbs, TripoSR outputs a canonical rotated coordinate frame, and no ground-truth 3D scan exists for reference-based accuracy metrics.
