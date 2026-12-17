"""GLB, batch ZIP, and JSON report download endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse

from app.core.dependencies import get_current_user, get_job_service, get_storage_paths
from app.core.paths import StoragePaths
from app.db.models import User
from app.services.job_service import JobService

router = APIRouter(prefix="/api", tags=["downloads"])


@router.get("/download/{job_id}")
def download_glb(
    job_id: str,
    current_user: User = Depends(get_current_user),
    paths: StoragePaths = Depends(get_storage_paths),
    job_service: JobService = Depends(get_job_service),
) -> FileResponse:
    """Download the generated GLB model file."""
    try:
        safe_id = paths._sanitize_id(job_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        job = job_service.get_job(safe_id, user_id=current_user.id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc

    glb_path = paths.generated / safe_id / "model.glb"
    if not job or not glb_path.is_file():
        raise HTTPException(status_code=404, detail="Generated GLB file not found.")

    filename = f"{job.model_name}.glb"
    return FileResponse(
        path=glb_path,
        media_type="model/gltf-binary",
        filename=filename,
    )


@router.get("/download/batch/{batch_id}")
def download_batch_zip(
    batch_id: str,
    current_user: User = Depends(get_current_user),
    paths: StoragePaths = Depends(get_storage_paths),
    job_service: JobService = Depends(get_job_service),
) -> FileResponse:
    """Download the ZIP archive containing all batch GLBs and JSON report."""
    try:
        batch = job_service.get_batch(batch_id, user_id=current_user.id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc

    try:
        zip_path = paths.archive_path(batch_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not batch or not zip_path.is_file():
        raise HTTPException(status_code=404, detail="Batch ZIP archive not found.")

    return FileResponse(
        path=zip_path,
        media_type="application/zip",
        filename=f"Ditto3D_Models_{batch_id}.zip",
    )


@router.get("/download/batch/{batch_id}/report")
def download_batch_report(
    batch_id: str,
    current_user: User = Depends(get_current_user),
    paths: StoragePaths = Depends(get_storage_paths),
    job_service: JobService = Depends(get_job_service),
) -> FileResponse:
    """Download the JSON generation report for a batch run."""
    try:
        batch = job_service.get_batch(batch_id, user_id=current_user.id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc

    try:
        report_path = paths.report_path(batch_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not batch or not report_path.is_file():
        raise HTTPException(status_code=404, detail="Batch report not found.")

    return FileResponse(
        path=report_path,
        media_type="application/json",
        filename=f"Ditto3D_report_{batch_id}.json",
    )
