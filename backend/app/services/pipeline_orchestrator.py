"""17-stage modular reconstruction pipeline orchestrator with strict image conditioning & per-job isolation."""

from __future__ import annotations

import time
import uuid
from pathlib import Path
from typing import Dict, Optional

import trimesh

from app.config import Settings
from app.core.exceptions import MeshValidationError
from app.core.logging import get_logger
from app.core.schemas import (
    CandidateStatus,
    JobStatus,
    MeshCandidate,
    PipelineStageRecord,
    ReconstructionJob,
    ReconstructionRequest,
    StageStatus,
    utc_now_iso,
)
from app.geometry.boundaries import analyze_boundary_topology
from app.geometry.components import analyze_components
from app.geometry.seam_analysis import detect_severe_defect_edges
from app.geometry.topology import analyze_topology
from app.services.export_service import ExportService
from app.services.geometry_validation_service import GeometryValidationService
from app.services.mesh_cleaning_service import MeshCleaningService
from app.services.mesh_repair_service import MeshRepairService
from app.services.reconstruction_service import (
    ReconstructionService,
    compute_file_sha256,
    prepare_conditioning_image,
)
from app.services.segmentation_service import SegmentationService
from app.storage.artifact_manager import ArtifactManager
from app.storage.project_manager import ProjectManager

logger = get_logger("isaii.pipeline")

PIPELINE_STAGES = [
    "input_image_ingestion",
    "image_validation_and_preprocessing",
    "segmentation",
    "segmentation_quality_assessment",
    "3d_reconstruction_inference",
    "initial_mesh_loading",
    "mesh_component_analysis",
    "geometry_cleaning",
    "topology_analysis",
    "boundary_and_seam_analysis",
    "localized_repair_planning",
    "candidate_generation",
    "geometric_quality_assessment",
    "texture_and_uv_validation",
    "glb_ply_export",
    "export_reload_verification",
    "artifact_registration",
]


class PipelineOrchestrator:
    """Executes the 17-stage ISAII pipeline asynchronously with per-job isolation and full traceability."""

    def __init__(
        self,
        settings: Settings,
        project_manager: ProjectManager,
        artifact_manager: ArtifactManager,
        segmentation_service: SegmentationService,
        reconstruction_service: ReconstructionService,
        cleaning_service: MeshCleaningService,
        repair_service: MeshRepairService,
        validation_service: GeometryValidationService,
        export_service: ExportService,
    ) -> None:
        self.settings = settings
        self.projects = project_manager
        self.artifacts = artifact_manager
        self.segmentation = segmentation_service
        self.reconstruction = reconstruction_service
        self.cleaning = cleaning_service
        self.repair = repair_service
        self.validation = validation_service
        self.export = export_service
        self._jobs: Dict[str, ReconstructionJob] = {}

    def create_job(self, req: ReconstructionRequest) -> ReconstructionJob:
        self.projects.get_project(req.project_id)
        job_id = f"job_{uuid.uuid4().hex[:10]}"
        stages = [
            PipelineStageRecord(stage_number=i + 1, name=name)
            for i, name in enumerate(PIPELINE_STAGES)
        ]
        job = ReconstructionJob(
            job_id=job_id,
            project_id=req.project_id,
            selected_backend=req.backend,
            stages=stages,
        )
        self._jobs[job_id] = job
        return job

    def get_job(self, job_id: str) -> Optional[ReconstructionJob]:
        return self._jobs.get(job_id)

    def _run_stage(self, job: ReconstructionJob, idx: int, fn):
        stage = job.stages[idx]
        stage.status = StageStatus.RUNNING
        job.current_stage = stage.name
        job.updated_at = utc_now_iso()
        t0 = time.perf_counter()
        try:
            outputs = fn() or {}
            stage.status = StageStatus.COMPLETED
            stage.outputs = outputs
            stage.duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            job.progress_percent = round(((idx + 1) / len(job.stages)) * 100.0, 1)
            job.updated_at = utc_now_iso()
            return outputs
        except Exception as exc:
            stage.status = StageStatus.FAILED
            stage.message = str(exc)
            stage.duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            raise

    def execute_job(self, job_id: str, req: ReconstructionRequest) -> None:
        job = self._jobs[job_id]
        job.status = JobStatus.RUNNING
        job.updated_at = utc_now_iso()

        # Isolated per-job directories prevent cross-job collisions
        job_temp_dir = self.settings.temp_dir / job_id
        job_mesh_dir = self.settings.generated_mesh_dir / job_id
        job_temp_dir.mkdir(parents=True, exist_ok=True)
        job_mesh_dir.mkdir(parents=True, exist_ok=True)

        try:
            proj = self.projects.get_project(req.project_id)
            img_aid = req.image_artifact_id or proj.input_image_artifact_id
            img_path: Optional[Path] = None
            img_filename: Optional[str] = None
            img_sha256: Optional[str] = None
            img_size: Optional[int] = None
            mask_path = job_temp_dir / f"{job_id}_mask.png"
            rgba_path = job_temp_dir / f"{job_id}_rgba.png"
            white_path = job_temp_dir / f"{job_id}_white.png"
            seg_meta: dict = {}

            # 1. Input image ingestion (strictly required; never substitute a demo apple)
            def s1():
                nonlocal img_path, img_filename, img_sha256, img_size
                if not img_aid:
                    raise MeshValidationError(
                        "No uploaded image is attached to this project. "
                        "Please upload an image before starting 3D reconstruction."
                    )
                art = self.artifacts.get_artifact(img_aid)
                img_path = Path(art.path)
                if not img_path.exists():
                    raise MeshValidationError(f"Uploaded image file not found on disk: {img_path}")
                img_filename = art.name
                img_sha256 = compute_file_sha256(img_path)
                img_size = int(img_path.stat().st_size)
                logger.info(
                    "Job %s | stage=input_image_ingestion | filename=%s | size=%d | sha256=%s | path=%s",
                    job_id,
                    img_filename,
                    img_size,
                    img_sha256,
                    img_path,
                )
                return {
                    "job_id": job_id,
                    "image_artifact_id": img_aid,
                    "original_filename": img_filename,
                    "file_size": img_size,
                    "sha256": img_sha256,
                    "actual_path": str(img_path),
                }

            self._run_stage(job, 0, s1)

            # 2. Image validation & preprocessing
            def s2():
                assert img_path is not None
                info = self.segmentation.validate_input_image(img_path)
                logger.info(
                    "Job %s | stage=image_validation | dimensions=%sx%s | mode=%s",
                    job_id,
                    info["width"],
                    info["height"],
                    info["mode"],
                )
                return info

            self._run_stage(job, 1, s2)

            # 3. Segmentation & V14 normalization
            def s3():
                nonlocal seg_meta
                assert img_path is not None
                if req.segmentation_method == "none":
                    # Preserve original image directly as RGBA without background stripping
                    from PIL import Image

                    with Image.open(img_path) as im:
                        im.convert("RGBA").save(rgba_path)
                        im.convert("RGB").save(white_path)
                    seg_meta = {
                        "segmentation_method": "none",
                        "rgba_path": str(rgba_path),
                        "white_bg_path": str(white_path),
                        "alpha_coverage": 1.0,
                    }
                else:
                    seg_meta = self.segmentation.normalize_rgba_square(
                        img_path,
                        rgba_path,
                        white_path,
                        output_mask_path=mask_path,
                    )
                    seg_meta["segmentation_method"] = req.segmentation_method
                return seg_meta

            self._run_stage(job, 2, s3)

            # 4. Segmentation quality assessment
            def s4():
                if seg_meta and req.segmentation_method != "none":
                    qa = self.segmentation.assess_segmentation_quality(
                        seg_meta["alpha_coverage"],
                        bbox_area_fraction=seg_meta.get("bbox_area_fraction"),
                    )
                    if not qa["quality_pass"]:
                        raise MeshValidationError(f"Segmentation quality gate failed: {qa['warning']}")
                    return qa
                return {"skipped": True, "reason": "segmentation_method=none"}

            self._run_stage(job, 3, s4)

            # 5. 3D reconstruction inference (conditioned on the segmented/uploaded image)
            raw_mesh: Optional[trimesh.Trimesh] = None
            infer_meta: dict = {}

            def s5():
                nonlocal raw_mesh, infer_meta
                cond_path = rgba_path if rgba_path.exists() else img_path
                assert cond_path is not None
                _, tensor_nchw, cond_meta = prepare_conditioning_image(cond_path)
                logger.info(
                    "Job %s | stage=3d_reconstruction_inference | backend=%s | input=%s | sha256=%s | tensor=%s",
                    job_id,
                    req.backend,
                    cond_meta["filename"],
                    cond_meta["sha256"],
                    list(tensor_nchw.shape),
                )
                raw_mesh, infer_meta = self.reconstruction.run_inference(
                    cond_path,
                    backend=req.backend,
                    job_id=job_id,
                )
                infer_meta["source_upload_sha256"] = img_sha256
                infer_meta["conditioning_sha256"] = cond_meta["sha256"]
                infer_meta["conditioning_tensor_shape"] = cond_meta["tensor_shape"]
                infer_meta["original_filename"] = img_filename
                return infer_meta

            self._run_stage(job, 4, s5)

            # 6. Initial mesh loading & immutable source save
            source_id = f"src_{job_id}"
            source_glb = job_mesh_dir / f"{source_id}_raw.glb"

            def s6():
                assert raw_mesh is not None
                raw_mesh.export(source_glb)
                return {
                    "vertices": int(len(raw_mesh.vertices)),
                    "faces": int(len(raw_mesh.faces)),
                    "raw_glb": str(source_glb),
                }

            self._run_stage(job, 5, s6)

            # 7. Mesh component analysis
            def s7():
                assert raw_mesh is not None
                comps = analyze_components(raw_mesh)
                return {"component_count": len(comps), "largest_faces": comps[0]["faces"] if comps else 0}

            self._run_stage(job, 6, s7)

            # 8. Geometry cleaning
            cleaned_mesh: Optional[trimesh.Trimesh] = None

            def s8():
                nonlocal cleaned_mesh
                assert raw_mesh is not None
                cleaned_mesh, stats = self.cleaning.clean_mesh(raw_mesh)
                return stats

            self._run_stage(job, 7, s8)

            # 9. Topology analysis
            topo_before: dict = {}

            def s9():
                nonlocal topo_before
                assert cleaned_mesh is not None
                topo_before = analyze_topology(cleaned_mesh)
                return topo_before

            self._run_stage(job, 8, s9)

            # 10. Boundary and seam analysis
            def s10():
                assert cleaned_mesh is not None
                b = analyze_boundary_topology(cleaned_mesh.faces, len(cleaned_mesh.vertices))
                d = detect_severe_defect_edges(cleaned_mesh)
                return {
                    "boundary_edges": b["boundary_edges"],
                    "boundary_components": b["boundary_components"],
                    "severe_defect_edges": d["severe_edge_count"],
                }

            self._run_stage(job, 9, s10)

            # 11. Localized repair planning
            needs_winding_repair = False

            def s11():
                nonlocal needs_winding_repair
                needs_winding_repair = (
                    not topo_before.get("is_winding_consistent", True)
                    or topo_before.get("directed_winding_conflicts", 0) > 0
                )
                return {"needs_winding_repair": needs_winding_repair}

            self._run_stage(job, 10, s11)

            # 12. Candidate generation
            candidate_mesh: Optional[trimesh.Trimesh] = None
            candidate_id = f"cand_{job_id}_{uuid.uuid4().hex[:6]}"

            def s12():
                nonlocal candidate_mesh
                assert cleaned_mesh is not None
                if needs_winding_repair:
                    candidate_mesh, info = self.repair.apply_controlled_winding_repair(cleaned_mesh)
                    return info
                candidate_mesh = cleaned_mesh.copy()
                return {"faces_reoriented": 0, "note": "Winding already consistent."}

            self._run_stage(job, 11, s12)

            # 13, 14, 15, 16: Export GLB/PLY, reload verification, and validation report
            export_paths: dict = {}
            export_val = None

            def s13_prep():
                assert candidate_mesh is not None
                return {
                    "candidate_vertices": len(candidate_mesh.vertices),
                    "candidate_faces": len(candidate_mesh.faces),
                }

            self._run_stage(job, 12, s13_prep)

            def s14():
                assert candidate_mesh is not None
                has_uv = hasattr(candidate_mesh.visual, "uv") and getattr(candidate_mesh.visual, "uv", None) is not None
                return {"has_uv": bool(has_uv)}

            self._run_stage(job, 13, s14)

            def s15():
                nonlocal export_paths, export_val
                assert candidate_mesh is not None
                export_paths, export_val = self.export.export_mesh(
                    candidate_mesh,
                    job_mesh_dir,
                    stem=candidate_id,
                )
                logger.info(
                    "Job %s | stage=glb_ply_export | glb=%s | ply=%s",
                    job_id,
                    export_paths.get("glb"),
                    export_paths.get("ply"),
                )
                return {k: str(v) for k, v in export_paths.items()}

            self._run_stage(job, 14, s15)

            val_report = None

            def s16():
                nonlocal val_report
                assert candidate_mesh is not None
                val_report = self.validation.validate(
                    candidate_mesh,
                    candidate_id=candidate_id,
                    source_version=f"{req.backend}_pipeline",
                    export_validation=export_val,
                    source_rgba_path=rgba_path if rgba_path.exists() else None,
                    is_linear_color0=False,
                )
                report_path = self.settings.report_dir / f"{candidate_id}_validation.json"
                report_path.write_text(val_report.model_dump_json(indent=2), encoding="utf-8")
                return {
                    "overall_status": val_report.overall_status.value,
                    "glb_reload_valid": export_val.glb_reload_valid,
                }

            self._run_stage(job, 15, s16)

            # 17. Artifact & Candidate registration
            def s17():
                glb_art = self.artifacts.register_artifact(
                    name=f"{candidate_id}.glb",
                    kind="mesh_glb",
                    path=export_paths["glb"],
                    immutable=True,
                    metadata={"job_id": job_id, "source_upload_sha256": img_sha256},
                )
                ply_art = self.artifacts.register_artifact(
                    name=f"{candidate_id}.ply",
                    kind="mesh_ply",
                    path=export_paths["ply"],
                    immutable=True,
                    metadata={"job_id": job_id, "source_upload_sha256": img_sha256},
                )
                cand = MeshCandidate(
                    candidate_id=candidate_id,
                    project_id=req.project_id,
                    source_id=source_id,
                    algorithm_version=f"{req.backend}_v1",
                    status=CandidateStatus.EXPERIMENTAL,
                    processing_config={"job_id": job_id, "backend": req.backend, **infer_meta},
                    artifact_paths={
                        "glb_artifact_id": glb_art.artifact_id,
                        "ply_artifact_id": ply_art.artifact_id,
                        "glb": str(export_paths["glb"]),
                        "ply": str(export_paths["ply"]),
                    },
                    validation_report=val_report,
                )
                self.artifacts.register_candidate(cand)
                self.projects.add_candidate(req.project_id, candidate_id, set_active=True)
                job.result_candidate_id = candidate_id
                return {"candidate_id": candidate_id, "glb_artifact_id": glb_art.artifact_id}

            self._run_stage(job, 16, s17)

            job.status = JobStatus.COMPLETED
            job.current_stage = "completed"
            job.updated_at = utc_now_iso()
        except Exception as exc:
            logger.exception("Pipeline job %s failed", job_id)
            job.status = JobStatus.FAILED
            job.error = str(exc)
            job.updated_at = utc_now_iso()

    def ingest_external_glb(
        self,
        project_id: str,
        glb_source_path: Path,
        source_image_sha256: str,
        model_version: str,
        checkpoint_version: str,
        inference_device: str,
        inference_duration_ms: float,
        external_job_id: Optional[str] = None,
    ) -> MeshCandidate:
        """Ingest a GLB produced on a Kaggle/remote GPU worker, reload-validate, and register it."""
        self.projects.get_project(project_id)
        job_id = external_job_id or f"kaggle_{uuid.uuid4().hex[:10]}"
        job_mesh_dir = self.settings.generated_mesh_dir / job_id
        job_mesh_dir.mkdir(parents=True, exist_ok=True)

        loaded = trimesh.load(glb_source_path, force="mesh", process=False)
        if isinstance(loaded, trimesh.Scene):
            geoms = [g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
            if not geoms:
                raise MeshValidationError("Uploaded Kaggle GLB scene contains no valid Trimesh geometry.")
            mesh = geoms[0].copy()
        else:
            mesh = loaded.copy()

        if len(mesh.vertices) == 0 or len(mesh.faces) == 0:
            raise MeshValidationError("Uploaded Kaggle GLB contains empty geometry.")

        candidate_id = f"cand_{job_id}_{uuid.uuid4().hex[:6]}"
        export_paths, export_val = self.export.export_mesh(
            mesh,
            job_mesh_dir,
            stem=candidate_id,
        )
        if not export_val.glb_reload_valid:
            raise MeshValidationError("GLB reload validation failed for ingested GPU mesh.")

        val_report = self.validation.validate(
            mesh,
            candidate_id=candidate_id,
            source_version=model_version,
            export_validation=export_val,
        )
        report_path = self.settings.report_dir / f"{candidate_id}_validation.json"
        report_path.write_text(val_report.model_dump_json(indent=2), encoding="utf-8")

        glb_art = self.artifacts.register_artifact(
            name=f"{candidate_id}.glb",
            kind="mesh_glb",
            path=export_paths["glb"],
            immutable=True,
            metadata={"job_id": job_id, "source_upload_sha256": source_image_sha256},
        )
        ply_art = self.artifacts.register_artifact(
            name=f"{candidate_id}.ply",
            kind="mesh_ply",
            path=export_paths["ply"],
            immutable=True,
            metadata={"job_id": job_id, "source_upload_sha256": source_image_sha256},
        )

        cand = MeshCandidate(
            candidate_id=candidate_id,
            project_id=project_id,
            source_id=f"kaggle_{job_id}",
            algorithm_version=model_version,
            status=CandidateStatus.EXPERIMENTAL,
            processing_config={
                "job_id": job_id,
                "mode": f"neural_{model_version}",
                "is_neural_reconstruction": True,
                "model_version": model_version,
                "checkpoint_version": checkpoint_version,
                "inference_device": inference_device,
                "inference_duration_ms": inference_duration_ms,
                "source_upload_sha256": source_image_sha256,
            },
            artifact_paths={
                "glb_artifact_id": glb_art.artifact_id,
                "ply_artifact_id": ply_art.artifact_id,
                "glb": str(export_paths["glb"]),
                "ply": str(export_paths["ply"]),
            },
            validation_report=val_report,
        )
        self.artifacts.register_candidate(cand)
        self.projects.add_candidate(project_id, candidate_id, set_active=True)
        return cand
