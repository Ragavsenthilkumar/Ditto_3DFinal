# Ditto3D Model Weights

Pretrained TripoSR model weights (`stabilityai/TripoSR`) are **not** committed to Git due to their size (~1.02 GB).

## Setup

Run the model download script from the project root:

```bash
python scripts/download_model.py
```

This downloads `config.yaml` and `model.ckpt` from `stabilityai/TripoSR` on Hugging Face into `backend/weights/TripoSR/` (or reuses existing files without re-downloading).

Alternatively, set `DITTO3D_MODEL_DIR` in `backend/.env` to either:
- A local directory containing `config.yaml` and `model.ckpt`
- `stabilityai/TripoSR` to use the Hugging Face Hub cache automatically
