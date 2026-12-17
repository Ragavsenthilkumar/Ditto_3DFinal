"""ZIP archive and JSON report generation service for Ditto3D batch runs."""

from __future__ import annotations

import json
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.paths import StoragePaths


class ArchiveService:
    """Packages batch GLB outputs and JSON reports into downloadable archives."""

    def __init__(self, paths: Optional[StoragePaths] = None) -> None:
        self.paths = paths or StoragePaths()

    def create_batch_package(
        self,
        batch_id: str,
        items: List[Dict[str, Any]],
        glb_files: List[tuple[str, Path]],
    ) -> tuple[Path, Path]:
        """Write JSON report and bundle successful GLBs + report into a Ditto3D ZIP."""
        report_path = self.paths.report_path(batch_id)
        report_path.parent.mkdir(parents=True, exist_ok=True)
        report_path.write_text(json.dumps(items, indent=2), encoding="utf-8")

        zip_path = self.paths.archive_path(batch_id)
        zip_path.parent.mkdir(parents=True, exist_ok=True)

        with zipfile.ZipFile(
            zip_path, "w", compression=zipfile.ZIP_DEFLATED
        ) as archive:
            for arc_name, file_path in glb_files:
                if file_path.is_file():
                    archive.write(file_path, arcname=arc_name)
            archive.write(report_path, arcname="Ditto3D_generation_report.json")

        return zip_path, report_path
