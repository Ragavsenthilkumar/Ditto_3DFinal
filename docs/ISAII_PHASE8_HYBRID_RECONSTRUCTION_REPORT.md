# ISAII Phase 8 — Hybrid Dual-Branch Reconstruction Report

## 1. Pre-Implementation Model Manager Verification

Verified against FastAPI (`TestClient` + `/api/reconstruction/models`):
- `/api/reconstruction/models` returned `200 OK` with `exclusive_mode: true` and live hardware telemetry (`Quadro T2000`, `4.0 GB` total VRAM, `3.22 GB` free).
- `triposr`: `compatible: true`, `checkpoint_status: "available"` (`model.ckpt`), `required_vram_gb: 2.8`.
- `hunyuan3d_v21`: `compatible: false` with explicit warnings for missing `hy3dshape`, missing checkpoint, and insufficient VRAM (`6.8 GB` required vs `4.00 GB` detected); rejected gracefully with no silent fallback.
- Multi-model conflict inputs (`backends=["triposr", "hunyuan3d_v21"]`, `backend="triposr+hunyuan3d_v21"`) rejected with HTTP `409 ModelSelectionConflictError`.

---

## 2. Phase 8 Hybrid Architecture (`hybrid`)

- **GPU Branch (Geometry):** TripoSR generates the primary 3D geometry (`mc_resolution=128`) under the exclusive GPU execution lock (`_resolve_gpu_engine("hybrid") == "triposr"`). No second GPU model is ever loaded.
- **CPU Branch (Appearance):** `extract_cpu_appearance()` ([hybrid_fusion.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/hybrid_fusion.py)) runs concurrently in a bounded `ThreadPoolExecutor(max_workers=1)` to extract high-resolution sRGB foreground RGBA, tight subject bounding box, and foreground appearance stats without assuming matching mesh topology.
- **Visibility-Aware Fusion:** `fuse_appearance_onto_mesh()` partitions the TripoSR mesh into Front (`fn_z >= 0`) and Back (`fn_z < 0`) UV charts (`1024x512` atlas), runs a `+Z` screen-space z-buffer visibility check to isolate front-visible triangles, projects the high-resolution CPU foreground texture onto visible front regions, preserves TripoSR vertex colours on occluded/unseen surfaces, dilates atlas gutters (`distance_transform_edt`) to eliminate seam bleeding, and exports a glTF 2.0 `PBRMaterial` (`baseColorTexture` + `uv`) via [export_service.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/export_service.py).
- **Model Manager & UI Integration:** Registered `hybrid` in [model_manager.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/ml/model_manager.py), [reconstruction_service.py](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/backend/app/services/reconstruction_service.py), [types/api.ts](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/frontend/src/types/api.ts), [friendlyText.ts](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/frontend/src/utils/friendlyText.ts), and [ProjectWorkspacePage.tsx](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/frontend/src/pages/ProjectWorkspacePage.tsx).

---

## 3. Multi-Object Comparison: CPU-only vs TripoSR-only vs Hybrid

Measured on local **Quadro T2000 (4.0 GB VRAM)** from [phase8_summary.json](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase8_hybrid_benchmark/phase8_summary.json):

| Object | Mode | Vertices | Faces | Duration (ms) | Silhouette IoU | Delta E 2000 | Surface Tex Cov | Front Visible Faces | Unseen Faces | GLB Reload |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **Apple** | `geometry_repair_only` | 6,170 | 12,336 | 344.15 | 0.9653 | 11.68 | — | — | — | PASS |
| **Apple** | `triposr` | 18,130 | 36,256 | 56,734.15 | 0.9697 | 14.30 | — | — | — | PASS |
| **Apple** | `hybrid` | 18,735 | 36,256 | 24,213.58 | 0.9697 | **0.26** | 1.00 | 44.86% | 55.14% | PASS |
| **Spider-Man** | `geometry_repair_only` | 3,350 | 6,696 | 578.14 | 0.9290 | 12.58 | — | — | — | PASS |
| **Spider-Man** | `triposr` | 10,347 | 20,694 | 26,147.96 | 0.7542 | 24.87 | — | — | — | PASS |
| **Spider-Man** | `hybrid` | 11,470 | 20,694 | 18,930.72 | 0.7542 | **2.81** | 1.00 | 44.80% | 55.20% | PASS |
| **Chair** | `geometry_repair_only` | 3,866 | 7,732 | 805.65 | 0.9137 | 21.13 | — | — | — | PASS |
| **Chair** | `triposr` | 8,638 | 17,276 | 28,520.59 | 0.7477 | 31.01 | — | — | — | PASS |
| **Chair** | `hybrid` | 9,396 | 17,276 | 18,378.61 | 0.7477 | **1.85** | 1.00 | 41.80% | 58.20% | PASS |
| **Hamburger** | `geometry_repair_only` | 3,140 | 6,276 | 628.75 | 0.9557 | 16.87 | — | — | — | PASS |
| **Hamburger** | `triposr` | 14,038 | 28,072 | 30,111.73 | 0.8313 | 25.32 | — | — | — | PASS |
| **Hamburger** | `hybrid` | 16,571 | 28,072 | 20,900.44 | 0.8313 | **0.86** | 1.00 | 27.95% | 72.05% | PASS |

### Key Observations & Honest Limitations
1. **Colour Fidelity Improvement:** CIEDE2000 (`Delta E 2000`) on front-visible surfaces improved dramatically across every category (`14.30 -> 0.26` on Apple, `24.87 -> 2.81` on Spider-Man, `31.01 -> 1.85` on Chair, `25.32 -> 0.86` on Hamburger).
2. **Unseen Surfaces & Uncertain Geometry:** Between `55.14%` and `72.05%` of mesh faces are unseen/occluded from the single front view and rely on TripoSR's neural colour fallback (explicitly reported in `unseen_face_ratio` and `unseen_surface_note`).
3. **No Ground-Truth 3D Scans:** True 3D geometric accuracy (Chamfer, Hausdorff, point-to-surface error) remains unverified without reference 3D scans (`NEEDS_REVIEW`).

---

## 4. Artifact Links
- Summary JSON: [phase8_summary.json](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase8_hybrid_benchmark/phase8_summary.json)
- Apple Hybrid GLB & 6-view: [apple_hybrid.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase8_hybrid_benchmark/apple/hybrid/apple_hybrid.glb) | [apple_hybrid_six_view.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase8_hybrid_benchmark/apple/hybrid/apple_hybrid_six_view.png)
- Spider-Man Hybrid GLB & 6-view: [spiderman_hybrid.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase8_hybrid_benchmark/spiderman/hybrid/spiderman_hybrid.glb) | [spiderman_hybrid_six_view.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase8_hybrid_benchmark/spiderman/hybrid/spiderman_hybrid_six_view.png)
- Chair Hybrid GLB & 6-view: [chair_hybrid.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase8_hybrid_benchmark/chair/hybrid/chair_hybrid.glb) | [chair_hybrid_six_view.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase8_hybrid_benchmark/chair/hybrid/chair_hybrid_six_view.png)
- Hamburger Hybrid GLB & 6-view: [hamburger_hybrid.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase8_hybrid_benchmark/hamburger/hybrid/hamburger_hybrid.glb) | [hamburger_hybrid_six_view.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/phase8_hybrid_benchmark/hamburger/hybrid/hamburger_hybrid_six_view.png)
