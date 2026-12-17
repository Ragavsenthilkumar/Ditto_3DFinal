# ISAII Artifact Inventory

Inventory of input assets, model checkpoints, and generated 3D/report artifacts documented in `isaii_final.ipynb`.
> **Note:** All paths below were recorded in the Kaggle notebook environment (`/kaggle/input/...` and `/kaggle/working/...`). None of these binary assets are currently stored inside `Ditto3D_2`; the backend abstracts them via configurable environment paths.

---

## 1. Input Datasets & Reference Images

| Asset | Original Notebook Path | Specs / Notes |
|---|---|---|
| Spider-Man (`isaii-spidey`) | `/kaggle/input/datasets/shashvanthpcsbs/isaii-spidey/images.jpg` | `597×335` RGB JPEG |
| Chair / Toy (`isaii-spidey`) | `/kaggle/input/datasets/shashvanthpcsbs/isaii-spidey/{chair,toy}.jpg` | Multi-object test images |
| `isaii-3` Batch | `/kaggle/input/datasets/ragavcs/isaii-3/{chair,shoe,toy}.jpg` | Chair/Shoe/Toy reconstruction set |
| Apple (`Object B`) Reference | `/kaggle/input/datasets/shashvanthpcsbs/asdfgsdfghjkl/sample 3d img.jpg` | `452×678` RGB JPEG -> saved as `ISAII_Apple_Reference.png` (`144.34 KB`) |
| Recovered Spider-Man GLB | `/kaggle/input/datasets/shashvanthpcsbs/isaii-spiderman-01-glb/ISAII_spiderman_0(1).glb` | Runtime-reset recovery input |

---

## 2. Model Checkpoints & Repositories

| Model / Repo | Source / Identifier | Notebook Path / Cache |
|---|---|---|
| **TripoSR** | `VAST-AI-Research/TripoSR` + `stabilityai/TripoSR` (`config.yaml`, `model.ckpt`) | `/kaggle/working/TripoSR` |
| **SPAR3D** | `Stability-AI/stable-point-aware-3d` | `/kaggle/working/SPAR3D` |
| **Hunyuan3D-2.1 Repo** | `Tencent-Hunyuan/Hunyuan3D-2.1` (commit `82920d643c0dc2f7bfd7255f45f62d386edfe60c`) | `/kaggle/working/Hunyuan3D-2.1` |
| **Hunyuan3D-2.1 Shape** | `tencent/Hunyuan3D-2.1` (`hunyuan3d-dit-v2-1/model.fp16.ckpt`, `hunyuan3d-vae-v2-1/model.fp16.ckpt`) | HF cache snapshot `0b94677654c57bb9a6b6845cd7b704ccf551d327` |
| **Hunyuan3D-2.1 Paint** | `tencent/Hunyuan3D-2.1` (`hunyuan3d-paintpbr-v2-1/*`) | Same HF cache snapshot |
| **SAM ViT-Base** | `facebook/sam-vit-base` | Hugging Face Hub cache |
| **DINOv2-Giant** | `facebook/dinov2-giant` (`model.safetensors`, `4.234 GB`) | HF cache snapshot `611a9d42f2335e0f921f1e313ad3c1b7178d206d` |
| **RealESRGAN** | `RealESRGAN_x4plus.pth` (`0.062 GB`) | `/kaggle/working/Hunyuan3D-2.1/hy3dpaint/ckpt/RealESRGAN_x4plus.pth` |

---

## 3. Generated Apple Pipeline Artifacts (`ISAII_V15_3D_RECONSTRUCTION`)

| Version | Artifact Path (relative to `$ROOT`) | Metrics & Classification |
|---|---|---|
| **V14** | `../ISAII_V14_Reconstruction_Package/ISAII_Apple_V14_{Master_RGBA,Hunyuan_Input,Silhouette}.png`, `V14_Metadata.json` | `1024×1024`, `36.44%` alpha coverage — **Approved Input** |
| **V15.3** | `ISAII_Apple_V15_Raw.glb`, `ISAII_Apple_V15_Candidate.glb`, `ISAII_V15_Generation_Report.json` | `124,864` V, `249,728` F, watertight — **Original Source** |
| **V15.9** | `ISAII_V15_9_Planar_Patch.glb`, `ISAII_V15_9_Experimental_Mesh.glb` | Isolated `96,578`-face planar sheet & remainder |
| **V16.4** | `ISAII_V16_4_Apple_Body_Only.glb`, `ISAII_V16_4_Apple_Body_Report.json` | `24,491` V, `48,839` F, non-watertight body |
| **V16.6** | `V16_6_BOUNDARY_CLOSURE/ISAII_Apple_V16_6_Capped.glb` | `24,927` V, `49,854` F, watertight, volume `0.0964177` |
| **V16.13** | `V16_13_SEAM_CORRECTION/ISAII_Apple_V16_13_Candidate.glb` | `24,927` V, `49,854` F, Taubin-smoothed cap |
| **V16.52 / V16.52.1** | `V16_52_WINDING_REPAIR/ISAII_Apple_V16_52_Repaired.{glb,ply}`, `ISAII_V16_52_1_Export_Report.json` | `27,682` V, `55,364` F, watertight, winding consistent, Euler `0`, volume `0.0964177` (`997,316 B` GLB) — **Approved Fallback** |
| **V16.60–V16.63** | `V16_60_Dominant_Vertices.npy`, `V16_63_Best_Patch_Face_Mask.npy`, `ISAII_V16_6{0..3}_Report.json` | Ring-2 patch (`2,941` F, `513` boundary edges) — **Diagnostic** |
| **V16.64 / V16.64.4** | `V16_64_RING2_REPAIR_CANDIDATE/ISAII_Apple_V16_64_Ring2_Candidate.{glb,ply}`, `V16_64_4_FACE_FORENSIC/V16_64_4_Report.json` | Mean normal dev `30.77°`, `524` faces `>90°`, `369` `>150°` — **Rejected** |

---

## 4. Separate Spider-Man & Batch Artifacts

- **Spider-Man TripoSR:** `/kaggle/working/ISAII_SpiderMan_Test/SpiderMan_Cleaned.glb` (`31,268` V, `62,540` F, watertight), `/kaggle/working/ISAII_Automated/ISAII_Final.glb`.
- **Spider-Man Hunyuan3D + PBR:** `/kaggle/working/ISAII_Hunyuan3D/ISAII_spiderman_0.glb`, `/kaggle/working/ISAII_Object_Targeting/ISAII_SpiderMan_PBR.glb` (`350,066` F).
- **Multi-Object Batch:** `/kaggle/working/Isaii_FINAL/Isaii_All_3D_Models.zip` (`Isaii_Chair.glb`, `Isaii_Shoe.glb`, `Isaii_Toy.glb`).
