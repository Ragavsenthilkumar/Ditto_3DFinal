# ISAII Notebook Forensic Analysis

**Source Notebook:** `isaii_final.ipynb` (615 total cells: 613 code cells, 2 Markdown cells at Cells 222 & 308, 163 code cells with saved outputs; `nbformat 4.4`, Python `3.13.16` on Kaggle Tesla T4).

---

## 1. Chronological Development Phases

| Phase | Cell Range | Focus & Workflow | Key Outcomes |
|---|---|---|---|
| **1. TripoSR Bring-up** | 000–099 | Kaggle GPU/CUDA checks, `VAST-AI-Research/TripoSR` clone, `torchmcubes` build with `scikit-build-core`, `rembg` optional import patch, `transformers==4.46.0` pin, `teapot.png` GLB test | Established working TripoSR inference and `run.py` parent-directory creation fix |
| **2. Early Apple & Multi-Object Audits** | 100–167 | Apple cutout/white-bg/`rembg` TripoSR tests (100–130), `SnapTo3D` multi-object (`shoe`, `chair`, `toy`) reconstruction & boundary loop audits (132–167) | Identified 35 closed 4-vertex boundary loops on Chair; developed `order_loop`, PCA planarity, quad diagonal, and surface continuity audits |
| **3. `isaii-3` Batch & Local Surface Audits** | 168–194 | Python 3.13 / PyTorch 2.11 + CUDA 13 recovery, `torchmcubes` build, Chair/Shoe/Toy batch GLB generation, 35-loop local surface & vertex-pair connectivity audits | Documented pinched triangles & near-coincident opposite vertex pairs; fixed Matplotlib `Poly3DCollection` rendering |
| **4. Spider-Man (`isaii-spidey`) TripoSR & SPAR3D** | 195–227 | `isaii-spidey/images.jpg` TripoSR inference, component split (6 components -> `SpiderMan_Cleaned.glb`: 31,268 V, 62,540 F, watertight), SPAR3D `--low-vram-mode` test | Kept strictly separate from Apple pipeline; established `rembg` + 18% padding + largest-component cleanup |
| **5. Hunyuan3D-2.1 & SAM Segmentation (Spider-Man)** | 228–349 | `Tencent-Hunyuan/Hunyuan3D-2.1` (commit `82920d643c0dc2f7bfd7255f45f62d386edfe60c`), DINOv2 attention key fix (`transformers==4.46.0`), `accelerate.cpu_offload_with_hook`, `facebook/sam-vit-base` (14 pos + 6 neg + bbox + morph refinement), `ISAII_spiderman_0.glb`, `custom_rasterizer` & `mesh_inpaint_processor` builds | Resolved `enable_model_cpu_offload` failure via manual hook offload; produced `1024×1024` SAM RGBA input |
| **6. Dual-Stream PBR Texturing (Spider-Man)** | 350–441 | `hy3dpaint` `HunyuanPaintPipeline` + `Dino_v2` CPU/CUDA hook swapping, `xatlas` UV wrap, `LightweightImageEnhancer` (LANCZOS fallback for RealESRGAN on Py3.13), `MeshRender` baking & `texture_inpaint`, `ISAII_SpiderMan_PBR.glb` (350,066 F) | Validated Blender-free `bpy` stub + CPU-first dual-stream UNet offloading on T4 |
| **7. Apple (`Object B`) Discovery & GrabCut V1–V14** | 442–516 | Located `asdfgsdfghjkl/sample 3d img.jpg` (`452×678`), generated raw `ISAII_Apple_Shape_v1.glb` (370,450 V / 740,884 F) with flat base-sheet artifact, iterated GrabCut V1–V13 + V14 `1024×1024` normalization | Eliminated base-sheet artifact via V13/V14 segmentation; fixed V9 polarity inversion; caught `pipeline.to("cuda")` returning `None` (Cell 516) |
| **8. Apple V15.1–V15.9 Baseline & Planar Isolation** | 517–525 | V15.1 recovery, V15.2 preflight, V15.3 Hunyuan3D-2.1 inference -> `ISAII_Apple_V15_Raw.glb` (124,864 V / 249,728 F, watertight), V15.4–V15.9 PCA/cross-section/planar-layer detection (`Y=-0.3181`, 96,578 faces = 41.9% area) | Confirmed intrinsic flattening / dual planar base sheet in V15.3 raw mesh |
| **9. V16.0–V16.15 Extraction, Cap Closure & Seam Audits** | 526–546 | V16.2–V16.3 dual planar layer removal (`Y_LOW=-0.319232`, `Y_HIGH=-0.307498`), V16.4 apple body (24,491 V / 48,839 F), V16.5 145-edge boundary loop, V16.6 concentric 3-ring cap (`24,927` V / `49,854` F, watertight), V16.7–V16.15 seam audits & V16.13 Taubin smoothing | Found severe ~152° mean / ~162.5° median seam angle between body and cap; V16.13 Taubin smoothing reduced mean seam angle by only `0.05°` |
| **10. V16.16–V16.48 Hub/Fan Forensic Investigation** | 547–581 | Root-caused seam discontinuity, isolated 10 bottom patches sharing degree-20 hub vertex `24926` (V16.28–V16.37), reconstructed 145-edge ordered ring (V16.45), proved 10 local polar-angle zig-zag reversals causing folded triangles (V16.44–V16.47) | Proved the discontinuity was geometric folding (not topological winding), with all 145 fan faces having `min_angle < 5°` |
| **11. V16.49–V16.52.1 Multi-Ring Fan & Winding Repair** | 582–588 | V16.49 replaced 145-face hub fan with 20-layer multi-ring fan (`27,682` V / `55,364` F, `Winding: False`), V16.51 BFS 2-coloring identified 145 inverted faces, V16.52 flipped those 145 faces, V16.52.1 reload-validated GLB | **V16.52 Approved Fallback**: `27,682` V, `55,364` F, watertight, consistent winding, Euler=0, volume `0.0964177` |
| **12. V16.53–V16.63 Transition Forensic & Ring-2 Patch** | 589–603 | V16.53–V16.55 visual/seam/fidelity audits, V16.56–V16.60 clustered 400+ >150° geometric folds in transition region (`521` dominant vertices), V16.61–V16.63 adaptive Ring-0..8 expansion | **V16.63**: Ring-2 (`2,941` F, `1,728` V, `513` boundary edges, 1 closed loop, 0 branches) is smallest valid patch |
| **13. V16.64–V16.64.6 Constrained Repair & Rejection** | 604–610 | Ring-2 constrained Laplacian smoothing (`ITERATIONS=12, LAMBDA=0.12`); Cell 604 crashed on `trimesh.triangles.normals` tuple; V16.64.3–V16.64.6 direct geometric audit | **V16.64 Rejected**: mean normal dev `30.77°`, median `2.28°`, P95 `161.81°`, `524` faces >90°, `369` faces >150° |
| **14. Repo Sync & Export Attempts** | 611–614 | Git push failed (no GitHub credentials in Kaggle); notebook export scripts hit multi-notebook / empty-JSON errors | Operational Kaggle handoff cells |

---

## 2. Independent Workflows Preserved Separately

1. **Spider-Man (`isaii-spidey`) Workflow:** TripoSR + SAM ViT-Base + Hunyuan3D-2.1 Shape + `hy3dpaint` PBR Texturing (`ISAII_SpiderMan_PBR.glb`).
2. **Multi-Object (`SnapTo3D` / `isaii-3`) Workflow:** TripoSR batch reconstruction of `chair`, `shoe`, `toy` + 35-loop Chair boundary audit.
3. **Apple (`Object B`, V14–V16.64.6) Workflow:** GrabCut V13/V14 + Hunyuan3D-2.1 V15.3 + Dual-Layer Removal V16.3 + Boundary Closure V16.6 + Winding Repair V16.52 (Fallback) + Transition Forensics V16.56–V16.63 + Constrained Repair V16.64 (Rejected).
