"""Small, append-only experiment manifest writer (standard library only)."""
from __future__ import annotations

import hashlib
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from ai_platform.datasets import inspect_jsonl


def _file_sha256(path: str | Path) -> str:
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def create_run(
    config_path: str | Path,
    dataset_paths: list[str],
    output_dir: str | Path = "runs",
    revision: str | None = None,
) -> Path:
    """Create a run manifest; does not start training or modify model weights."""
    config_path = Path(config_path)
    datasets = [inspect_jsonl(path) for path in dataset_paths]
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid.uuid4().hex[:8]
    run_dir = Path(output_dir) / run_id
    run_dir.mkdir(parents=True, exist_ok=False)
    manifest: dict[str, Any] = {
        "schema_version": 1,
        "run_id": run_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "status": "prepared",
        "revision": revision,
        "config": {"path": str(config_path), "sha256": _file_sha256(config_path)},
        "datasets": datasets,
        "metrics": None,
        "checkpoint": None,
        "notes": "Manifest only. Training must be launched explicitly.",
    }
    destination = run_dir / "run.json"
    temporary = run_dir / "run.json.tmp"
    temporary.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(destination)
    return destination
