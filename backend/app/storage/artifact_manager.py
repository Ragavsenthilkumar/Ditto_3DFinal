"""Artifact and mesh candidate registry with immutability and promotion guards."""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Dict, List, Optional

from app.core.exceptions import (
    CandidatePolicyError,
    ImmutableAssetError,
    ResourceNotFoundError,
)
from app.core.schemas import (
    ArtifactRecord,
    CandidateStatus,
    MeshCandidate,
    OverallValidationStatus,
)


class ArtifactManager:
    """Manages immutable source assets, generated artifacts, and mesh candidate lifecycle."""

    def __init__(self, storage_root: Path) -> None:
        self.storage_root = Path(storage_root)
        self.storage_root.mkdir(parents=True, exist_ok=True)
        self._artifacts_file = self.storage_root / "artifacts_registry.json"
        self._candidates_file = self.storage_root / "candidates_registry.json"
        self._artifacts: Dict[str, ArtifactRecord] = {}
        self._candidates: Dict[str, MeshCandidate] = {}
        self._load()
        self._ensure_historical_baselines()

    def _load(self) -> None:
        if self._artifacts_file.exists():
            raw = json.loads(self._artifacts_file.read_text(encoding="utf-8"))
            self._artifacts = {k: ArtifactRecord(**v) for k, v in raw.items()}
        if self._candidates_file.exists():
            raw = json.loads(self._candidates_file.read_text(encoding="utf-8"))
            self._candidates = {k: MeshCandidate(**v) for k, v in raw.items()}

    def _save(self) -> None:
        self._artifacts_file.write_text(
            json.dumps({k: v.model_dump() for k, v in self._artifacts.items()}, indent=2),
            encoding="utf-8",
        )
        self._candidates_file.write_text(
            json.dumps({k: v.model_dump() for k, v in self._candidates.items()}, indent=2),
            encoding="utf-8",
        )

    def _ensure_historical_baselines(self) -> None:
        """Preserve V16.52 as approved fallback and V16.64 as rejected in the registry."""
        changed = False
        if "apple_v16_52_fallback" not in self._candidates:
            self._candidates["apple_v16_52_fallback"] = MeshCandidate(
                candidate_id="apple_v16_52_fallback",
                source_id="apple_v15_3_raw",
                algorithm_version="V16.52",
                status=CandidateStatus.APPROVED_FALLBACK,
                processing_config={
                    "source_cells": [587, 588],
                    "vertices": 27682,
                    "faces": 55364,
                    "euler_number": 0,
                    "signed_volume": 0.09641770595592976,
                    "watertight": True,
                    "winding_consistent": True,
                },
                artifact_paths={
                    "notebook_glb": "V16_52_WINDING_REPAIR/ISAII_Apple_V16_52_Repaired.glb",
                    "notebook_ply": "V16_52_WINDING_REPAIR/ISAII_Apple_V16_52_Repaired.ply",
                },
                notes=(
                    "Approved topology fallback from notebook V16.52/V16.52.1. "
                    "Passes topology & GLB reload checks, but retains transition-region geometric folds."
                ),
            )
            changed = True

        if "apple_v16_64_rejected" not in self._candidates:
            self._candidates["apple_v16_64_rejected"] = MeshCandidate(
                candidate_id="apple_v16_64_rejected",
                source_id="apple_v16_52_fallback",
                algorithm_version="V16.64",
                status=CandidateStatus.REJECTED,
                processing_config={
                    "source_cells": [604, 607, 608, 610],
                    "patch": "ring2_2941_faces",
                    "iterations": 12,
                    "lambda": 0.12,
                    "normal_deviation_mean_deg": 30.768616942310103,
                    "normal_deviation_median_deg": 2.2849452559307983,
                    "normal_deviation_p95_deg": 161.80979687189858,
                    "faces_above_90_deg": 524,
                    "faces_above_150_deg": 369,
                },
                artifact_paths={
                    "notebook_glb": "V16_64_RING2_REPAIR_CANDIDATE/ISAII_Apple_V16_64_Ring2_Candidate.glb",
                    "forensic_report": "V16_64_4_FACE_FORENSIC/V16_64_4_Report.json",
                },
                notes=(
                    "REJECTED candidate from notebook V16.64-V16.64.6. "
                    "Constrained Laplacian smoothing caused 524 face inversions (>90 deg) and 369 near-reversals (>150 deg)."
                ),
            )
            changed = True

        if changed:
            self._save()

    def register_artifact(
        self,
        name: str,
        kind: str,
        path: Path,
        immutable: bool = True,
        metadata: Optional[dict] = None,
        artifact_id: Optional[str] = None,
    ) -> ArtifactRecord:
        p = Path(path)
        if not p.exists():
            raise ResourceNotFoundError(f"Artifact file does not exist: {p}")

        aid = artifact_id or f"art_{uuid.uuid4().hex[:12]}"
        if aid in self._artifacts and self._artifacts[aid].immutable:
            raise ImmutableAssetError(f"Cannot overwrite immutable artifact '{aid}'.")

        record = ArtifactRecord(
            artifact_id=aid,
            name=name,
            kind=kind,
            path=str(p.resolve()),
            size_bytes=int(p.stat().st_size),
            immutable=immutable,
            metadata=metadata or {},
        )
        self._artifacts[aid] = record
        self._save()
        return record

    def get_artifact(self, artifact_id: str) -> ArtifactRecord:
        if artifact_id not in self._artifacts:
            raise ResourceNotFoundError(f"Artifact '{artifact_id}' not found.")
        return self._artifacts[artifact_id]

    def list_artifacts(self, kind: Optional[str] = None) -> List[ArtifactRecord]:
        items = list(self._artifacts.values())
        if kind:
            items = [a for a in items if a.kind == kind]
        return items

    def register_candidate(self, candidate: MeshCandidate) -> MeshCandidate:
        if candidate.candidate_id == "apple_v16_64_rejected" and candidate.status != CandidateStatus.REJECTED:
            raise CandidatePolicyError("V16.64 must remain classified as REJECTED.")
        self._candidates[candidate.candidate_id] = candidate
        self._save()
        return candidate

    def get_candidate(self, candidate_id: str) -> MeshCandidate:
        if candidate_id not in self._candidates:
            raise ResourceNotFoundError(f"Candidate '{candidate_id}' not found.")
        return self._candidates[candidate_id]

    def list_candidates(self, project_id: Optional[str] = None) -> List[MeshCandidate]:
        items = list(self._candidates.values())
        if project_id:
            items = [c for c in items if c.project_id == project_id]
        return items

    def promote_candidate(self, candidate_id: str, target_status: CandidateStatus) -> MeshCandidate:
        """Enforce strict promotion rules: rejected/unvalidated candidates cannot become production."""
        cand = self.get_candidate(candidate_id)

        if cand.status == CandidateStatus.REJECTED or cand.algorithm_version.startswith("V16.64"):
            raise CandidatePolicyError(
                f"Candidate '{candidate_id}' ({cand.algorithm_version}) is REJECTED and cannot be promoted."
            )

        if target_status == CandidateStatus.PRODUCTION:
            if cand.validation_report is None:
                raise CandidatePolicyError("Cannot promote candidate to production without a validation report.")
            if cand.validation_report.overall_status != OverallValidationStatus.PASS:
                raise CandidatePolicyError(
                    f"Cannot promote candidate with status '{cand.validation_report.overall_status.value}' to production."
                )

        updated = cand.model_copy(update={"status": target_status})
        self._candidates[candidate_id] = updated
        self._save()
        return updated
