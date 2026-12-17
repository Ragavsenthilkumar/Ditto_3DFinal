# ISAII Production Readiness Audit & Migration Matrix

---

## 1. Notebook-to-Backend Migration Matrix

| Notebook Algorithm | Source Cells | Backend Module | Status | Test Evidence |
|---|---|---|---|---|
| Square RGBA Normalization (V14) | 121, 310, 515 | `services/segmentation_service.py` | **Migrated** | `test_api.py::test_full_project_upload_reconstruction_and_scene_flow` |
| Topology & Edge-Valence Audit | 126, 533, 585, 598 | `geometry/topology.py` | **Migrated** | `test_topology.py` (3/3 passed) |
| BFS 2-Coloring Winding Repair (V16.52) | 585–588 | `geometry/topology.py`, `services/mesh_repair_service.py` | **Migrated (Approved Fallback)** | `test_topology.py::test_controlled_winding_repair_fixes_inverted_faces` |
| Connected Component & Largest Extraction | 142, 218–224, 481–484, 527 | `geometry/components.py` | **Migrated** | `test_geometry.py::test_largest_component_extraction` |
| Boundary Loop Ordering & Ring-N Expansion | 153, 533, 602–603 | `geometry/boundaries.py` | **Migrated** | `test_geometry.py::test_boundary_loop_ordering_and_patch_expansion` |
| Safe Face Normals & Dihedral Angles | 605–610 | `geometry/normals.py` | **Migrated (Tuple bug fixed)** | `test_geometry.py::test_normal_calculation_and_inversion_detection` |
| Triangle Quality & Min Angles | 570, 589, 600, 604 | `geometry/triangle_quality.py` | **Migrated** | `test_geometry.py::test_equilateral_triangle_quality` |
| Seam Continuity & Defect Edge Detection | 541, 592, 596–600 | `geometry/seam_analysis.py` | **Migrated** | Exercised in 17-stage pipeline (`test_api.py`) |
| Surface Distance (Chamfer / Hausdorff / P2S) | 549–550 | `geometry/surface_distance.py` | **Migrated** | `test_geometry.py::test_surface_distance_and_bbox_deviation` |
| Conservative Mesh Cleaning | 127, 218–226, 483–484, 519 | `services/mesh_cleaning_service.py` | **Migrated** | Exercised in 17-stage pipeline (`test_api.py`) |
| GLB/PLY Export & Reload Verification (V16.52.1) | 588 | `services/export_service.py` | **Migrated** | `test_validation.py::test_export_and_reload_validation` |
| Candidate Lifecycle & V16.52/V16.64 Guards | 587–588, 604–610 | `storage/artifact_manager.py` | **Migrated** | `test_validation.py::test_candidate_registry_preserves_v16_52_and_blocks_v16_64` |
| Two-Object Scene Composition | Phase 7 spec | `services/scene_service.py` | **Migrated** | `test_validation.py::test_two_object_scene_composition`, `test_api.py` |
| V16.64 Ring-2 Constrained Laplacian Repair | 604–610 | `services/mesh_repair_service.py` | **Rejected & Blocked** | `test_validation.py` asserts `CandidatePolicyError` |
| TripoSR / Hunyuan3D-2.1 / SAM / PBR Paint | 69–84, 282–441, 517–519 | `services/reconstruction_service.py`, `segmentation_service.py` | **Dispatcher Migrated (Requires GPU + Checkpoints)** | Hardware-aware guard; raises `DependencyUnavailableError` on CPU-only host |

---

## 2. Automated Test Execution Report

- **Command:** `.\.venv\Scripts\python.exe -m pytest -v backend/tests`
- **Result:** **15 passed, 0 failed** in `8.21s` (after fixing read-only PIL array copy in `segmentation_service.py` and adding `closest_point_naive` fallback in `surface_distance.py`).
- **Scope Limitation:** All 15 tests run against synthetic meshes, synthetic PNGs, and the `geometry_repair_only` CPU pipeline path. Real Kaggle GLB artifacts (`ISAII_Apple_V16_52_Repaired.glb`, etc.) and GPU ML inference were not executed because those assets and a CUDA GPU are not present in this local workspace.

---

## 3. Missing Assets, Missing Dependencies & Remaining Production Blockers

1. **Missing Binary Assets:** None of the Kaggle input images (`isaii-spidey`, `sample 3d img.jpg`, `isaii-3`) or generated GLB meshes (`V15_Raw`, `V16_52`, `V16_64`, `SpiderMan_PBR`) are present in `Ditto3D_2`.
2. **Missing ML/GPU Dependencies Locally:** `torch`, `transformers==4.46.0`, `diffusers==0.30.0`, `tsr` (TripoSR), `hy3dshape` (Hunyuan3D-2.1), `torchmcubes`, `xatlas`, `opencv-python`, `rembg`, and `rtree` are not installed in the local CPU `.venv`.
3. **No Ground-Truth 3D Reference Scan:** True geometric accuracy (such as a 95% accuracy threshold) cannot be verified without a ground-truth reference mesh.
4. **Apple Transition-Region Geometric Folds:** `V16.52` remains the **approved fallback** (`watertight=True`, `Euler=0`), but still contains 400+ `>150°` geometric folds inherited from `V16.6`/`V16.49`; `V16.64` is **rejected**. A new, non-inverting local remeshing/re-triangulation algorithm is still required before an Apple candidate can be promoted to `production_candidate`.
5. **No Existing Frontend:** `Ditto3D_2` had no frontend; a React/Three.js or `<model-viewer>` client must be connected to the FastAPI endpoints documented in `docs/API_SPECIFICATION.md`.
