# ISAII Failure Analysis Report

Every documented failure, crash, algorithmic defect, and rejected candidate observed in `isaii_final.ipynb`, with exact cell numbers and root causes.

---

## 1. Rejected Production Candidate: V16.64 Constrained Local Repair (Cells 604–610)

- **Attempted Algorithm:** Ring-2 patch (`2,941` faces, `1,728` vertices, `513` fixed boundary vertices, `1,215` interior vertices) smoothed with 12 iterations of uniform Laplacian (`LAMBDA = 0.12`).
- **Crash in Cell 604:** `TypeError: can't multiply sequence by non-int of type 'tuple'` because `trimesh.triangles.normals(triangles)` returns `(normals, valid)` rather than a plain `ndarray`.
- **Hotfix & Diagnosis (Cells 605–607):** Cell 605 (`V16.64.1`) failed with `ValueError` due to `(2, 2941)` inhomogeneous tuple shape; Cell 606 (`V16.64.2`) diagnosed the `(ndarray (2941,3), ndarray (2941,))` tuple; Cell 607 (`V16.64.3`) unpacked `before_normals[0]` and `after_normals[0]`.
- **Forensic Audit Results (Cells 607–610):**
  - Mean normal deviation: **`30.7686°`** (`~30.77°`)
  - Median normal deviation: **`2.2849°`** (`~2.28°`)
  - P95 normal deviation: **`161.8098°`** (`~161.81°`)
  - Maximum normal deviation: **`167.4669°`**
  - Faces with potential inversion (`> 90°`): **`524`**
  - Faces with near reversal (`> 150°`): **`369`**
  - Max interior vertex displacement: `0.02371` (exceeded the `0.01` gate in Cell 604).
- **Verdict:** **REJECTED.** Uniform Laplacian smoothing on a folded/pinched non-uniform patch collapsed/inverted 524 faces. Must never be exported as production or repeated without a newly justified algorithm and independent validation.

---

## 2. Geometric Fold Root Cause in V16.6 -> V16.49 -> V16.52 (Cells 534, 568–588, 594–600)

- **V16.6 Cap Closure (Cell 534):** Inserted center hub vertex `24926` (`[-0.005827, -0.295051, 0.019921]`, degree 20 in seam graph) and 3 concentric rings. Because the 145-vertex boundary loop was non-convex/wavy in polar angle, 10 local polar-angle reversals occurred along the inner ring (`V16.44–V16.47`), producing 10 upward-facing folded triangles (`normalY` `+0.8833` to `+0.9878`) even though topological winding was consistent (`0` directed-edge conflicts).
- **V16.13 Taubin Smoothing (Cell 542):** Smoothing only the 436 cap interior vertices with fixed seam reduced mean seam dihedral angle from `152.0413°` to `151.9886°` (`-0.0527°`) — ineffective because the seam itself had opposing normal orientations.
- **V16.49 Multi-Ring Fan (Cell 582):** Replaced the 145-face hub fan with 20 concentric interpolated rings (`5,655` new faces), which:
  1. Left `145` faces with inverted winding (`Winding consistent: False`), blocking export until V16.52 repaired them.
  2. Propagated the 10 ring-reversal folds across all 20 rings, creating **`400+` faces with `> 150°` dihedral discontinuities** in the transition region (`V16.57–V16.60`, max `179.7611°`).
- **V16.52 Fallback Status (Cells 587–588):** Passes all topological checks (`27,682` V, `55,364` F, watertight, winding consistent, Euler = `0`, volume `0.0964177`), so it is preserved as the **approved fallback**, but **not** production-ready due to the transition-region geometric folds.

---

## 3. Segmentation & Reconstruction Failures

- **GrabCut V9 Polarity Inversion (Cell 506):** Loading `ISAII_Apple_Reference_V8_GrabCut.png` as grayscale inverted foreground/background polarity (`78.57%` -> `68.04%` coverage instead of `~23%`). Fixed in V10 (Cell 507) via border median check.
- **V8-Locked Extraction Errors (Cells 510–511):** `FileNotFoundError` because `*v8*mask*.png` did not exist on disk.
- **V15 `pipeline.to("cuda")` Overwrite (Cell 516):** `Hunyuan3DDiTFlowMatchingPipeline.to("cuda")` mutates in place and returns `None`, causing `AttributeError: 'NoneType' object has no attribute 'eval'`. Fixed in V15.1 (Cell 517).
- **Hunyuan3D Return-Type Mismatch (Cells 317, 476):** `pipeline(...)` returned a `list` (Cell 317) or `trimesh.Trimesh` directly (Cell 476) instead of `.meshes` / `results[0][0]`.
- **Base-Sheet Artifact in Unsegmented Apple (Cells 477, 497–498, 519–525):** Raw RGB input with blue/light background caused TripoSR/Hunyuan3D to generate a flat planar base sheet (`96,578` faces = `41.9%` of V15.3 area).

---

## 4. Environment, Dependency & API Breakages

- **Transformers / DINOv2 Key Mismatch (Cells 213–215, 244–259, 458–470):** `transformers==5.20.2` renamed ViT/DINOv2 attention keys (`q_proj/k_proj/v_proj` vs `query/key/value`). Resolved by pinning `transformers==4.46.0`, `tokenizers==0.20.3`, `diffusers==0.30.0`, `huggingface-hub==0.36.0` (`0.26.2` for TripoSR).
- **`RealESRGAN` / `basicsr` Python 3.13 Incompatibility (Cells 415–418):** Replaced with `LightweightImageEnhancer` (PIL LANCZOS).
- **`pymeshlab` Missing `__version__` (Cell 455):** `AttributeError` on `pymeshlab.__version__`.
- **`trimesh` Attribute & Serialization Bugs:**
  - Cell 530: `AttributeError: 'Trimesh' object has no attribute 'edges_unique_counts'`.
  - Cell 544: `TypeError: Object of type bool is not JSON serializable` (`np.bool_`); fixed with `make_json_safe` (Cell 545).
  - Cell 587: `AttributeError: 'Trimesh' object has no attribute 'edges_boundary'`; fixed in V16.52.1 (Cell 588).
  - Cells 330, 535: `ValueError: output array is read-only` on `mesh.extents` in Matplotlib; fixed with `.copy()`.
- **No Ground-Truth Reference:** No ground-truth 3D scan exists in the notebook; true geometric accuracy (e.g., 95% accuracy claim) cannot be verified without a reference mesh.
