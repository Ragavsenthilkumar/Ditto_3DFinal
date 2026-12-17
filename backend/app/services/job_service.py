"""Background job orchestration, status tracking, and duplicate prevention."""

from __future__ import annotations

import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.paths import StoragePaths
from app.schemas.generation import (
    BatchGenerationRequest,
    GenerationRequest,
    JobStatus,
)
from app.schemas.responses import (
    BatchGenerationResponse,
    BatchItemStatus,
    GenerationJobResponse,
    MeshInfo,
)
from app.services.archive_service import ArchiveService
from app.services.history_service import HistoryService
from app.services.image_service import ImageService
from app.services.reconstruction_service import ReconstructionService
from app.utils.logger import get_logger

logger = get_logger("ditto3d.jobs")


class DuplicateJobError(Exception):
    """Raised when an active job already exists for the same upload."""

    def __init__(self, existing_job_id: str) -> None:
        self.existing_job_id = existing_job_id
        super().__init__(
            f"A generation job ({existing_job_id}) is already active for this upload."
        )


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class JobService:
    """Manages single and batch TripoSR reconstruction jobs."""

    def __init__(
        self,
        paths: Optional[StoragePaths] = None,
        reconstruction_service: Optional[ReconstructionService] = None,
        history_service: Optional[HistoryService] = None,
        archive_service: Optional[ArchiveService] = None,
        image_service: Optional[ImageService] = None,
    ) -> None:
        self.paths = paths or StoragePaths()
        self.image_service = image_service or ImageService(paths=self.paths)
        self.reconstruction = reconstruction_service or ReconstructionService(
            image_service=self.image_service, paths=self.paths
        )
        self.history = history_service or HistoryService(paths=self.paths)
        self.archive = archive_service or ArchiveService(paths=self.paths)
        self._lock = threading.Lock()
        self._jobs: Dict[str, Dict[str, Any]] = {}
        self._batches: Dict[str, Dict[str, Any]] = {}
        self._executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="ditto3d-job")

    def submit_single_job(
        self, req: GenerationRequest, user_id: Optional[str] = None
    ) -> GenerationJobResponse:
        """Queue a single-image 3D reconstruction job."""
        # Validate upload exists before creating job
        input_path = self.image_service.get_upload_image_path(req.upload_id)
        if user_id is not None:
            owner = self.image_service.get_upload_owner(req.upload_id)
            if owner != user_id:
                raise PermissionError("You do not have permission to use this upload.")

        with self._lock:
            for jid, job in self._jobs.items():
                if job["upload_id"] == req.upload_id and job["status"] in (
                    JobStatus.QUEUED.value,
                    JobStatus.RUNNING.value,
                ):
                    raise DuplicateJobError(jid)

            job_id = uuid.uuid4().hex[:12]
            now = _utc_now()
            model_name = (
                req.model_name.strip()
                if req.model_name and req.model_name.strip()
                else f"Ditto3D_{input_path.stem}"
            )
            record: Dict[str, Any] = {
                "job_id": job_id,
                "upload_id": req.upload_id,
                "user_id": user_id,
                "status": JobStatus.QUEUED.value,
                "stage": "Queued for reconstruction",
                "model_name": model_name,
                "created_at": now,
                "updated_at": now,
                "error": None,
                "output_available": False,
                "glb_size_mb": None,
                "mesh_info": None,
                "download_url": None,
                "preview_image_url": f"/api/upload/{req.upload_id}/preview",
            }
            self._jobs[job_id] = record
            self.history.save_metadata(job_id, record)

        self._executor.submit(self._execute_single_job, job_id, req)
        return self._to_job_response(record)

    def _execute_single_job(self, job_id: str, req: GenerationRequest) -> None:
        self._update_job(
            job_id,
            status=JobStatus.RUNNING.value,
            stage="Initializing reconstruction pipeline",
        )

        def on_stage(stage_text: str) -> None:
            self._update_job(job_id, stage=stage_text)

        try:
            output = self.reconstruction.run_single(
                job_id=job_id,
                upload_id=req.upload_id,
                chunk_size=req.chunk_size,
                mc_resolution=req.mc_resolution,
                foreground_ratio=req.foreground_ratio,
                remove_background=req.remove_background,
                stage_callback=on_stage,
            )
            self._update_job(
                job_id,
                status=JobStatus.SUCCEEDED.value,
                stage="Completed",
                output_available=True,
                glb_size_mb=output.glb_size_mb,
                mesh_info=output.mesh_info.model_dump(),
                download_url=f"/api/download/{job_id}",
            )
        except Exception as exc:
            logger.exception("Job %s failed: %s", job_id, exc)
            self._update_job(
                job_id,
                status=JobStatus.FAILED.value,
                stage="Failed",
                error=str(exc),
                output_available=False,
            )

    def _update_job(self, job_id: str, **updates: Any) -> None:
        with self._lock:
            record = self._jobs.get(job_id) or self.history.load_metadata(job_id)
            if not record:
                return
            record.update(updates)
            record["updated_at"] = _utc_now()
            self._jobs[job_id] = record
            self.history.save_metadata(job_id, record)

    def get_job(
        self, job_id: str, user_id: Optional[str] = None
    ) -> Optional[GenerationJobResponse]:
        with self._lock:
            record = self._jobs.get(job_id)
        if not record:
            record = self.history.load_metadata(job_id)
        if not record:
            return None
        if user_id is not None and record.get("user_id") != user_id:
            raise PermissionError("You do not have permission to access this job.")
        return self._to_job_response(record)

    def submit_batch_job(
        self, req: BatchGenerationRequest, user_id: Optional[str] = None
    ) -> BatchGenerationResponse:
        """Queue a batch of image-to-3D reconstructions with ZIP + JSON report."""
        batch_id = f"batch_{uuid.uuid4().hex[:10]}"
        now = _utc_now()
        item_jobs: List[Dict[str, Any]] = []

        for upload_id in req.upload_ids:
            input_path = self.image_service.get_upload_image_path(upload_id)
            if user_id is not None:
                owner = self.image_service.get_upload_owner(upload_id)
                if owner != user_id:
                    raise PermissionError("You do not have permission to use one or more uploads.")
            job_id = uuid.uuid4().hex[:12]
            model_name = f"Ditto3D_{input_path.stem}"
            job_record: Dict[str, Any] = {
                "job_id": job_id,
                "upload_id": upload_id,
                "user_id": user_id,
                "status": JobStatus.QUEUED.value,
                "stage": "Queued in batch",
                "model_name": model_name,
                "created_at": now,
                "updated_at": now,
                "error": None,
                "output_available": False,
                "glb_size_mb": None,
                "mesh_info": None,
                "download_url": None,
                "preview_image_url": f"/api/upload/{upload_id}/preview",
            }
            with self._lock:
                self._jobs[job_id] = job_record
            self.history.save_metadata(job_id, job_record)
            item_jobs.append(job_record)

        batch_record: Dict[str, Any] = {
            "batch_id": batch_id,
            "user_id": user_id,
            "status": JobStatus.QUEUED.value,
            "job_ids": [j["job_id"] for j in item_jobs],
            "created_at": now,
            "updated_at": now,
            "zip_available": False,
            "zip_download_url": None,
            "report_url": None,
        }
        with self._lock:
            self._batches[batch_id] = batch_record

        self._executor.submit(self._execute_batch_job, batch_id, item_jobs, req)
        return self.get_batch(batch_id)  # type: ignore[return-value]

    def _execute_batch_job(
        self,
        batch_id: str,
        item_jobs: List[Dict[str, Any]],
        req: BatchGenerationRequest,
    ) -> None:
        with self._lock:
            self._batches[batch_id]["status"] = JobStatus.RUNNING.value
            self._batches[batch_id]["updated_at"] = _utc_now()

        report_items: List[Dict[str, Any]] = []
        glb_files: List[tuple[str, Path]] = []

        for job in item_jobs:
            job_id = job["job_id"]
            single_req = GenerationRequest(
                upload_id=job["upload_id"],
                model_name=job["model_name"],
                chunk_size=req.chunk_size,
                mc_resolution=req.mc_resolution,
                foreground_ratio=req.foreground_ratio,
                remove_background=req.remove_background,
            )
            self._execute_single_job(job_id, single_req)
            updated = self.get_job(job_id)
            if updated and updated.status == JobStatus.SUCCEEDED:
                glb_path = self.paths.generation_dir(job_id) / "model.glb"
                arc_name = f"{updated.model_name}_{job_id}.glb"
                glb_files.append((arc_name, glb_path))
                report_items.append(
                    {
                        "job_id": job_id,
                        "model_name": updated.model_name,
                        "status": "SUCCESS",
                        "glb_filename": arc_name,
                        "size_mb": updated.glb_size_mb,
                        "mesh_info": updated.mesh_info.model_dump()
                        if updated.mesh_info
                        else None,
                    }
                )
            else:
                report_items.append(
                    {
                        "job_id": job_id,
                        "model_name": job["model_name"],
                        "status": "FAILED",
                        "error": updated.error if updated else "Unknown error",
                    }
                )

        self.archive.create_batch_package(batch_id, report_items, glb_files)

        all_failed = len(glb_files) == 0
        with self._lock:
            self._batches[batch_id]["status"] = (
                JobStatus.FAILED.value if all_failed else JobStatus.SUCCEEDED.value
            )
            self._batches[batch_id]["updated_at"] = _utc_now()
            self._batches[batch_id]["zip_available"] = True
            self._batches[batch_id]["zip_download_url"] = f"/api/download/batch/{batch_id}"
            self._batches[batch_id]["report_url"] = f"/api/download/batch/{batch_id}/report"

    def get_batch(
        self, batch_id: str, user_id: Optional[str] = None
    ) -> Optional[BatchGenerationResponse]:
        with self._lock:
            batch = self._batches.get(batch_id)
        if not batch:
            return None
        if user_id is not None and batch.get("user_id") != user_id:
            raise PermissionError("You do not have permission to access this batch.")

        items: List[BatchItemStatus] = []
        succeeded = 0
        failed = 0
        completed = 0

        for jid in batch["job_ids"]:
            job = self.get_job(jid)
            if not job:
                continue
            if job.status == JobStatus.SUCCEEDED:
                succeeded += 1
                completed += 1
            elif job.status == JobStatus.FAILED:
                failed += 1
                completed += 1
            items.append(
                BatchItemStatus(
                    upload_id=job.upload_id,
                    job_id=job.job_id,
                    model_name=job.model_name,
                    status=job.status,
                    stage=job.stage,
                    error=job.error,
                    glb_size_mb=job.glb_size_mb,
                    mesh_info=job.mesh_info,
                    download_url=job.download_url,
                )
            )

        return BatchGenerationResponse(
            batch_id=batch_id,
            status=JobStatus(batch["status"]),
            total=len(items),
            completed=completed,
            succeeded=succeeded,
            failed=failed,
            created_at=batch["created_at"],
            updated_at=batch["updated_at"],
            items=items,
            zip_available=batch["zip_available"],
            zip_download_url=batch["zip_download_url"],
            report_url=batch["report_url"],
        )

    @staticmethod
    def _to_job_response(record: Dict[str, Any]) -> GenerationJobResponse:
        mesh_raw = record.get("mesh_info")
        mesh_info = MeshInfo(**mesh_raw) if isinstance(mesh_raw, dict) else None
        return GenerationJobResponse(
            job_id=record["job_id"],
            upload_id=record["upload_id"],
            status=JobStatus(record["status"]),
            stage=record["stage"],
            model_name=record["model_name"],
            created_at=record["created_at"],
            updated_at=record["updated_at"],
            error=record.get("error"),
            output_available=bool(record.get("output_available", False)),
            glb_size_mb=record.get("glb_size_mb"),
            mesh_info=mesh_info,
            download_url=record.get("download_url"),
            preview_image_url=record.get("preview_image_url"),
        )
