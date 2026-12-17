# ISAII Phase 2 — Visual QA & Two-Object 3D Scene Report

---

## A. Object A Visual QA (`chair_triposr_128.glb`)

- **Source GLB (Unmodified):** [chair_triposr_128.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/meshes/local_triposr_validation/chair_triposr_128.glb)
- **QA Report:** [chair_a_qa_report.json](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/visual_qa/chair_a_qa_report.json)
- **Six-View Previews:** [chair_a_six_view_sheet.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/visual_qa/chair_a_six_view_sheet.png) (`front`, `back`, `left`, `right`, `top`, `three_quarter` saved under `data/reports/visual_qa/`)
- **Measured Metrics:**
  - `vertices`: `9,918` | `faces`: `19,836` | `valid_normals`: `19,836`
  - `connected_components`: `1` | `watertight`: `True` | `winding_consistent`: `True` | `euler_number`: `0`
  - `boundary_edges`: `0` | `nonmanifold_edges`: `0` | `degenerate_faces`: `0` | `duplicate_faces`: `0`
  - `bounds_min`: `[-0.4984, -0.2774, -0.3082]` | `bounds_max`: `[0.5682, 0.2938, 0.2942]`
  - `dimensions`: `[1.0666, 0.5712, 0.6024]`
  - `triangle_quality`: `min=0.000465`, `p05=0.1543`, `median=0.8616`, `mean=0.7365`, `below_005=327`
  - `dihedral_angles`: `p50=4.69°`, `p95=36.46°`, `max=114.90°`, `above_150_deg=0`
  - `vertex_colors`: `uint8 (9918, 4)`, RGB range `[6, 4, 4]`–`[241, 235, 240]`
- **Visual QA Findings:**
  - Genuine 3D chair geometry (4 legs, seat cushion, curved backrest) with consistent vertex colors and zero holes or floating fragments.
  - **Limitation 1 (Coordinate Orientation):** TripoSR outputs its canonical coordinate frame with the chair's upright axis along world `+X`, so it appears rotated sideways in standard Y-up views unless transformed.
  - **Limitation 2 (Resolution 128):** Minor marching-cubes stair-stepping on thin legs at `mc_resolution=128`.

---

## B. Object B Reconstruction & Visual QA

- **Identified Reference Image:** [proj_7776e42d7e_d33aa05d.jpg](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/inputs/proj_7776e42d7e_d33aa05d.jpg) (`25,017` bytes, the only uploaded image in `data/inputs/`, attached to project `proj_7776e42d7e`).
- **Output GLB:** [apple_b_triposr_128.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/meshes/local_triposr_validation/apple_b_triposr_128.glb)
- **QA Report:** [apple_b_qa_report.json](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/visual_qa/apple_b_qa_report.json)
- **Six-View Previews:** [apple_b_six_view_sheet.png](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/visual_qa/apple_b_six_view_sheet.png)
- **Inference & Validation Metrics:**
  - `model`: `stabilityai/TripoSR` (reused cached `5b521936b01fbe1890f6f9baed0254ab6351c04a/model.ckpt`, no duplicate download)
  - `device`: `cuda:0` (`Quadro T2000 with Max-Q Design`) | `mc_resolution`: `128` | `autocast_fp16`: `True`
  - `inference_duration_ms`: `25,138.17` (`25.14 s`) | `peak_gpu_memory_mb`: `2,586.92`
  - `vertices`: `15,727` | `faces`: `31,438` | `valid_normals`: `31,438`
  - `connected_components`: `8` | `watertight`: `True` | `winding_consistent`: `True` | `euler_number`: `8`
  - `dimensions`: `[0.5465, 0.9293, 0.9143]`
  - `vertex_colors`: `uint8 (15727, 4)` | `glb_reload_valid`: `True`
- **Visual QA Findings:**
  - Visual inspection of `apple_b_six_view_sheet.png` reveals that `proj_7776e42d7e_d33aa05d.jpg` is actually the **Spider-Man toy against a background surface** (rather than an apple), and because simple border-diff segmentation kept the full `[0, 0, 597, 335]` frame, TripoSR reconstructed the red/blue figure attached to a vertical backing board with `7` small floating fragments (`8` total components) and `21` dihedral angles `> 150°`.
  - No ground-truth 3D scan exists for either object, so reference-based geometric accuracy remains unverified.

---

## C. Combined Two-Object 3D Scene

- **Scene GLB:** [scene_a363067393.glb](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/scenes/scene_a363067393.glb) (`1,027,796` bytes)
- **Scene Report:** [two_object_scene_report.json](file:///c:/Users/G/OneDrive/Documents/Ditto3D_2/data/reports/visual_qa/two_object_scene_report.json)
- **Preserved Scene Nodes & Verification:**
  - `chair_object_a` (`chair_triposr_128`): `9,918` V, `19,836` F, `has_vertex_colors: True`, position `[-0.85, 0.0, 0.0]`, rotation `[0, 20°, 0]`
  - `apple_object_b` (`apple_b_triposr_128`): `15,727` V, `31,438` F, `has_vertex_colors: True`, position `[0.85, -0.25, 0.0]`, rotation `[0, -15°, 0]`
  - `reloaded_geometry_count`: `2` | `reload_valid`: `True`
  - `scene_dimensions`: `[2.3102, 0.7427, 0.6218]`
  - `inter_object_separation`: `1.0658` (`no_overlap: True`, `warnings: []`)
