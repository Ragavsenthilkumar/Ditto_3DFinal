"""Project lifecycle persistence for ISAII."""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Dict, List, Optional

from app.core.exceptions import ResourceNotFoundError
from app.core.schemas import ProjectCreateRequest, ProjectRecord


class ProjectManager:
    """Stores and retrieves ISAII reconstruction projects."""

    def __init__(self, storage_root: Path) -> None:
        self.storage_root = Path(storage_root)
        self.storage_root.mkdir(parents=True, exist_ok=True)
        self._file = self.storage_root / "projects_registry.json"
        self._projects: Dict[str, ProjectRecord] = {}
        self._load()

    def _load(self) -> None:
        if self._file.exists():
            raw = json.loads(self._file.read_text(encoding="utf-8"))
            self._projects = {k: ProjectRecord(**v) for k, v in raw.items()}

    def _save(self) -> None:
        self._file.write_text(
            json.dumps({k: v.model_dump() for k, v in self._projects.items()}, indent=2),
            encoding="utf-8",
        )

    def create_project(self, req: ProjectCreateRequest) -> ProjectRecord:
        pid = f"proj_{uuid.uuid4().hex[:10]}"
        record = ProjectRecord(
            project_id=pid,
            name=req.name,
            object_category=req.object_category,
            description=req.description,
        )
        self._projects[pid] = record
        self._save()
        return record

    def get_project(self, project_id: str) -> ProjectRecord:
        if project_id not in self._projects:
            raise ResourceNotFoundError(f"Project '{project_id}' not found.")
        return self._projects[project_id]

    def list_projects(self) -> List[ProjectRecord]:
        return list(self._projects.values())

    def attach_input_image(self, project_id: str, artifact_id: str) -> ProjectRecord:
        proj = self.get_project(project_id)
        updated = proj.model_copy(update={"input_image_artifact_id": artifact_id})
        self._projects[project_id] = updated
        self._save()
        return updated

    def add_candidate(self, project_id: str, candidate_id: str, set_active: bool = False) -> ProjectRecord:
        proj = self.get_project(project_id)
        cids = list(proj.candidate_ids)
        if candidate_id not in cids:
            cids.append(candidate_id)
        active = candidate_id if set_active else proj.active_candidate_id
        updated = proj.model_copy(update={"candidate_ids": cids, "active_candidate_id": active})
        self._projects[project_id] = updated
        self._save()
        return updated
