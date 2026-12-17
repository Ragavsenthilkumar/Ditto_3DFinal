# ISAII Local Pretrained TripoSR Implementation & Validation Report

## 1. Local Environment & Checkpoint Verification

- **Repository:** `third_party/TripoSR` (`tsr.system.TSR`)
- **Marching Cubes Backend:** CPU-only `third_party/TripoSR/torchmcubes.py` (`skimage.measure.marching_cubes`) — neural model remains on CUDA (`cuda:0`), only isosurface extraction runs on CPU.
- **Pretrained Checkpoint (Existing HF Cache, No Duplicate Download):**
  - `C:\Users\G\.cache\huggingface\hub\models--stabilityai--TripoSR\snapshots\5b521936b01fbe1890f6f9baed0254ab6351c04a\model.ckpt` (`1,677.25 MB`)
  - Loaded via `hf_hub_download(..., local_files_only=True)` in `backend/app/ml/gpu_inference_adapter.py`.
- **Hardware:** `Quadro T2000 with Max-Q Design` (`4.29 GB` VRAM), PyTorch `2.10.0+cu128`, CUDA operational.

---

## 2. Memory-Conscious Inference Architecture (`4 GB` VRAM)

Implemented in `backend/app/ml/gpu_inference_adapter.py` and `backend/app/config.py`:
- **Model Reuse:** `TSR` is loaded once onto `cuda:0` and cached on the singleton `GPUInferenceAdapter` across requests.
- **4 GB VRAM Controls:**
  - `torch.inference_mode()`
  - `torch.amp.autocast("cuda", dtype=torch.float16)` for `TSR.forward` with `scene_codes = scene_codes.float()` before `extract_mesh` (resolving the `expected scalar type Half but found Float` mismatch) and automatic finiteness fallback to `float32`.
  - Conservative `chunk_size = 2048` and `mc_resolution = 128`.
  - Peak VRAM monitoring (`torch.cuda.reset_peak_memory_stats` / `max_memory_allocated`), explicit `del scene_codes`, `gc.collect()`, `torch.cuda.empty_cache()`, and graceful `torch.cuda.OutOfMemoryError` handling.
- **Primary Backend Default:** `triposr` is now the default backend in `ReconstructionRequest` and `ProjectWorkspacePage.tsx`; `geometry_repair_only` remains explicitly labelled as `limited_cpu_silhouette_fallback` (`is_neural_reconstruction: false`).

---

## 3. Real Image-to-3D Validation & Resolution Benchmark (`chair.png`)

Benchmark saved at `data/reports/triposr_local_benchmark.json`:

| Resolution | Status | Device | Autocast FP16 | Duration (ms) | Peak GPU Memory (MB) | Vertices | Faces | Components | Watertight | Winding Consistent | Vertex Colors | GLB Reload Valid |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **128** | **SUCCESS** | `cuda:0` | `True` | `29,249.15` | `2,586.92` | `9,918` | `19,836` | `1` | `True` | `True` | `True` | `True` |
| **192** | **FAILED** | `cuda:0` | `True` | — | — | — | — | — | — | — | — | — |
| **256** | **FAILED** | `cuda:0` | `True` | — | — | — | — | — | — | — | — | — |

- **Artifact Path:** `data/meshes/local_triposr_validation/chair_triposr_128.glb` (`397,700` bytes)
- **Bounds (`128`):** `min = [-0.4984, -0.2774, -0.3082]`, `max = [0.5682, 0.2938, 0.2942]`
- **Dimensions (`128`):** `[1.0666, 0.5712, 0.6024]`
- **Failure Reason at `192` / `256`:** `CUDA error: an illegal memory access was encountered` on the `4.29 GB` Quadro T2000 Max-Q when evaluating `192^3` (`7.08M`) grid vertices on GPU inside `query_triplane`. Accordingly, `triposr_mc_resolution` is set to **`128`** as the safe default for `4 GB` VRAM.

---

## 4. Automated Test Verification

- `.\.venv\Scripts\python.exe -m pytest -v backend/tests`: **20 passed, 0 failed in 63.24s**, including `test_local_triposr_cuda_end_to_end` (uploads `third_party/TripoSR/examples/chair.png`, runs `backend="triposr"` on `cuda:0`, verifies `is_neural_reconstruction: True`, `peak_gpu_memory_mb > 0`, GLB reload, and vertex colors).
- **Quality Limitations:** No ground-truth 3D scan is available for `chair.png`, so reference-based geometric accuracy (Chamfer/Hausdorff vs ground truth) remains unverified.
