"""Persistent generation history and metadata management."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.paths import StoragePaths
from app.schemas.generation import JobStatus
from app.schemas.responses import HistoryItem, HistoryListResponse, MeshInfo
from app.utils.file_manager import safe_remove_tree


class HistoryService:
    """Reads, lists, and deletes persisted generation records."""

    def __init__(self, paths: Optional[StoragePaths] = None) -> None:
        self.paths = paths or StoragePaths()

    def save_metadata(self, job_id: str, metadata: Dict[str, Any]) -> Path:
        meta_path = self.paths.generation_dir(job_id) / "metadata.json"
        meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
        return meta_path

    def load_metadata(self, job_id: str) -> Optional[Dict[str, Any]]:
        meta_path = self.paths.generated / job_id / "metadata.json"
        if not meta_path.is_file():
            return None
        return json.loads(meta_path.read_text(encoding="utf-8"))

    def list_history(self, user_id: Optional[str] = None) -> HistoryListResponse:
        items: List[HistoryItem] = []
        total_mb = 0.0
        succeeded = 0
        failed = 0
        active = 0

        if self.paths.generated.exists():
            for job_dir in self.paths.generated.iterdir():
                if not job_dir.is_dir():
                    continue
                meta_file = job_dir / "metadata.json"
                if not meta_file.is_file():
                    continue
                try:
                    data = json.loads(meta_file.read_text(encoding="utf-8"))
                except Exception:
                    continue

                if user_id is not None and data.get("user_id") != user_id:
                    continue

                status = JobStatus(data.get("status", JobStatus.FAILED.value))
                if status == JobStatus.SUCCEEDED:
                    succeeded += 1
                elif status == JobStatus.FAILED:
                    failed += 1
                else:
                    active += 1

                glb_size = data.get("glb_size_mb")
                if glb_size:
                    total_mb += float(glb_size)

                mesh_raw = data.get("mesh_info")
                mesh_info = MeshInfo(**mesh_raw) if isinstance(mesh_raw, dict) else None
                job_id = data["job_id"]
                glb_exists = (job_dir / "model.glb").is_file()

                items.append(
                    HistoryItem(
                        job_id=job_id,
                        model_name=data.get("model_name", f"Ditto3D_{job_id}"),
                        status=status,
                        created_at=data.get("created_at", ""),
                        glb_size_mb=glb_size,
                        mesh_info=mesh_info,
                        download_url=f"/api/download/{job_id}" if glb_exists else None,
                        preview_image_url=data.get("preview_image_url"),
                    )
                )

        items.sort(key=lambda x: x.created_at, reverse=True)
        return HistoryListResponse(
            total=len(items),
            items=items,
            stats={
                "total_generations": len(items),
                "succeeded": succeeded,
                "failed": failed,
                "active": active,
                "total_glb_mb": round(total_mb, 3),
            },
        )

    def delete_generation(self, job_id: str, user_id: Optional[str] = None) -> bool:
        safe_id = self.paths._sanitize_id(job_id)
        if user_id is not None:
            meta = self.load_metadata(safe_id)
            if meta is None:
                return False
            if meta.get("user_id") != user_id:
                raise PermissionError("You do not have permission to delete this model.")
        target = self.paths.generated / safe_id
        return safe_remove_tree(target)
