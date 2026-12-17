"""17-stage modular reconstruction pipeline orchestrator (Phase Three)."""

from __future__ import annotations

import json
import time
import uuid
from pathlib import Path
from typing import Dict, List, Optional

import trimesh

from app.config import Settings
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
from app.services.reconstruction_service import ReconstructionService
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
    """Executes the 17-stage ISAII pipeline asynchronously and records stage telemetry."""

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
        job = ReconstructionJob(job_id=job_id, project_id=req.project_id, stages=stages)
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

        try:
            proj = self.projects.get_project(req.project_id)
            img_aid = req.image_artifact_id or proj.input_image_artifact_id
            img_path: Optional[Path] = None
            rgba_path = self.settings.temp_dir / f"{job_id}_rgba.png"
            white_path = self.settings.temp_dir / f"{job_id}_white.png"
            seg_meta: dict = {}

            # 1. Input image ingestion
            def s1():
                nonlocal img_path
                if img_aid:
                    art = self.artifacts.get_artifact(img_aid)
                    img_path = Path(art.path)
                    return {"image_artifact_id": img_aid, "path": str(img_path)}
                return {"image_artifact_id": None, "note": "No image provided; running geometry-only path."}

            self._run_stage(job, 0, s1)

            # 2. Image validation & preprocessing
            def s2():
                if img_path and img_path.exists():
                    return self.segmentation.validate_input_image(img_path)
                return {"skipped": True}

            self._run_stage(job, 1, s2)

            # 3. Segmentation & V14 normalization
            def s3():
                nonlocal seg_meta
                if img_path and img_path.exists():
                    seg_meta = self.segmentation.normalize_rgba_square(img_path, rgba_path, white_path)
                    return seg_meta
                return {"skipped": True}

            self._run_stage(job, 2, s3)

            # 4. Segmentation quality assessment
            def s4():
                if seg_meta:
                    return self.segmentation.assess_segmentation_quality(seg_meta["alpha_coverage"])
                return {"skipped": True}

            self._run_stage(job, 3, s4)

            # 5. 3D reconstruction inference
            raw_mesh: Optional[trimesh.Trimesh] = None
            infer_meta: dict = {}

            def s5():
                nonlocal raw_mesh, infer_meta
                target_img = white_path if white_path.exists() else (img_path or Path("none"))
                raw_mesh, infer_meta = self.reconstruction.run_inference(target_img, backend=req.backend)
                return infer_meta

            self._run_stage(job, 4, s5)

            # 6. Initial mesh loading & immutable source save
            source_id = f"src_{job_id}"
            source_glb = self.settings.generated_mesh_dir / f"{source_id}_raw.glb"

            def s6():
                assert raw_mesh is not None
                raw_mesh.export(source_glb)
                return {"vertices": int(len(raw_mesh.vertices)), "faces": int(len(raw_mesh.faces)), "raw_glb": str(source_glb)}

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

            # 12. Candidate generation (apply V16.52 controlled winding repair if needed)
            candidate_mesh: Optional[trimesh.Trimesh] = None
            candidate_id = f"cand_{uuid.uuid4().hex[:10]}"

            def s12():
                nonlocal candidate_mesh
                assert cleaned_mesh is not None
                if needs_winding_repair:
                    candidate_mesh, info = self.repair.apply_controlled_winding_repair(cleaned_mesh)
                    return info
                candidate_mesh = cleaned_mesh.copy()
                return {"faces_reoriented": 0, "note": "Winding already consistent."}

            self._run_stage(job, 11, s12)

            # 13 & 14 & 15 & 16: Export GLB/PLY, reload verification, and full validation report
            export_paths: dict = {}
            export_val = None

            def s13_prep():
                assert candidate_mesh is not None
                return {"candidate_vertices": len(candidate_mesh.vertices), "candidate_faces": len(candidate_mesh.faces)}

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
                    self.settings.generated_mesh_dir,
                    stem=candidate_id,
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
                    source_version="V16.52_pipeline",
                    export_validation=export_val,
                )
                report_path = self.settings.report_dir / f"{candidate_id}_validation.json"
                report_path.write_text(val_report.model_dump_json(indent=2), encoding="utf-8")
                return {"overall_status": val_report.overall_status.value, "glb_reload_valid": export_val.glb_reload_valid}

            self._run_stage(job, 15, s16)

            # 17. Artifact & Candidate registration
            def s17():
                glb_art = self.artifacts.register_artifact(
                    name=f"{candidate_id}.glb",
                    kind="mesh_glb",
                    path=export_paths["glb"],
                    immutable=True,
                )
                ply_art = self.artifacts.register_artifact(
                    name=f"{candidate_id}.ply",
                    kind="mesh_ply",
                    path=export_paths["ply"],
                    immutable=True,
                )
                cand = MeshCandidate(
                    candidate_id=candidate_id,
                    project_id=req.project_id,
                    source_id=source_id,
                    algorithm_version="V16.52_pipeline",
                    status=CandidateStatus.EXPERIMENTAL,
                    processing_config={"backend": req.backend, **infer_meta},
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
