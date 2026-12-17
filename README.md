# ISAII — 3D Reconstruction, Geometry Validation & Scene Backend

Production-oriented Python / FastAPI backend migrated from the experimental Kaggle notebook `isaii_final.ipynb` into `Ditto3D_2`.

---

## Project Structure

```text
Ditto3D_2/
├── .env.example
├── pyproject.toml
├── requirements.txt
├── README.md
├── docs/
│   ├── ISAII_NOTEBOOK_FORENSIC_ANALYSIS.md
│   ├── ISAII_ALGORITHM_REGISTRY.md
│   ├── ISAII_FAILURE_ANALYSIS.md
│   ├── ISAII_ARTIFACT_INVENTORY.md
│   ├── API_SPECIFICATION.md
│   ├── PRODUCTION_READINESS_AUDIT.md
│   └── openapi.json
└── backend/
    ├── app/
    │   ├── main.py
    │   ├── config.py
    │   ├── dependencies.py
    │   ├── api/routes/
    │   │   ├── health.py
    │   │   ├── projects.py
    │   │   ├── reconstruction.py
    │   │   ├── mesh.py
    │   │   ├── validation.py
    │   │   ├── artifacts.py
    │   │   └── scenes.py
    │   ├── core/
    │   │   ├── exceptions.py
    │   │   ├── logging.py
    │   │   └── schemas.py
    │   ├── geometry/
    │   │   ├── boundaries.py
    │   │   ├── components.py
    │   │   ├── normals.py
    │   │   ├── seam_analysis.py
    │   │   ├── surface_distance.py
    │   │   ├── topology.py
    │   │   └── triangle_quality.py
    │   ├── services/
    │   │   ├── export_service.py
    │   │   ├── geometry_validation_service.py
    │   │   ├── mesh_cleaning_service.py
    │   │   ├── mesh_repair_service.py
    │   │   ├── pipeline_orchestrator.py
    │   │   ├── reconstruction_service.py
    │   │   ├── scene_service.py
    │   │   └── segmentation_service.py
    │   └── storage/
    │       ├── artifact_manager.py
    │       └── project_manager.py
    └── tests/
        ├── test_api.py
        ├── test_geometry.py
        ├── test_topology.py
        └── test_validation.py
```

---

## Quick Start (CPU / Local Development)

1. Copy `.env.example` to `.env` and adjust paths/origins if needed.
2. Create and activate the virtual environment:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
3. Run the automated test suite:
   ```powershell
   .\.venv\Scripts\python.exe -m pytest -v backend/tests
   ```
4. Start the FastAPI server:
   ```powershell
   $env:PYTHONPATH="backend"
   .\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
   Interactive Swagger UI: `http://localhost:8000/docs`
   OpenAPI JSON: `http://localhost:8000/openapi.json` (also exported at `docs/openapi.json`).

---

## GPU / ML Worker Notes

- Geometry processing, topology validation, candidate management, GLB/PLY export, and two-object scene composition run on **CPU** with zero GPU requirement.
- Heavy ML inference (`TripoSR`, `Hunyuan3D-2.1`, `SAM ViT-Base`) requires installing the optional `[ml]` dependencies from `pyproject.toml` on a CUDA-enabled worker (e.g., Kaggle T4) with Hugging Face checkpoints configured via `ISAII_CHECKPOINT_DIR`.
