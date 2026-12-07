"""Local model registry with explicit promotion and rollback gates.

This registry stores metadata only; checkpoint files remain in a local artifact
store and are never overwritten by registry operations.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


class RegistryError(ValueError):
    """Raised when a model lifecycle operation is unsafe or invalid."""


_VERSION = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")


def sha256_file(path: str | Path) -> str:
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _read_registry(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {"schema_version": 1, "active_version": None, "previous_version": None, "models": {}}
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise RegistryError(f"Cannot read registry {path}: {exc}") from exc
    if not isinstance(value, dict) or value.get("schema_version") != 1 or not isinstance(value.get("models"), dict):
        raise RegistryError("Registry has an unsupported or invalid schema")
    return value


def _write_registry(path: Path, value: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary_name = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(value, handle, ensure_ascii=False, indent=2, allow_nan=False)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary_name, path)
    finally:
        if os.path.exists(temporary_name):
            os.unlink(temporary_name)


def register_candidate(
    version: str,
    checkpoint: str | Path,
    evaluation_report: str | Path,
    run_manifest: str | Path,
    registry_path: str | Path = "artifacts/model_registry.json",
) -> dict[str, Any]:
    """Register a checkpoint only when its evaluation report explicitly passes."""
    if not _VERSION.fullmatch(version):
        raise RegistryError("Version must be 1-64 safe characters (letters, digits, dot, underscore, hyphen)")
    checkpoint_path = Path(checkpoint)
    report_path = Path(evaluation_report)
    run_path = Path(run_manifest)
    for label, item in (("checkpoint", checkpoint_path), ("evaluation report", report_path), ("run manifest", run_path)):
        if not item.is_file():
            raise RegistryError(f"{label.capitalize()} does not exist: {item}")
    try:
        report = json.loads(report_path.read_text(encoding="utf-8"))
        run = json.loads(run_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise RegistryError(f"Invalid evaluation report or run manifest: {exc}") from exc
    if not isinstance(report, dict) or report.get("passed") is not True:
        raise RegistryError("Evaluation report must explicitly contain passed: true")
    metrics = report.get("metrics")
    if not isinstance(metrics, dict) or not metrics:
        raise RegistryError("Evaluation report must contain a non-empty metrics object")
    for name, value in metrics.items():
        if not isinstance(name, str) or isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
            raise RegistryError(f"Metric {name!r} must be a finite number")
    if not isinstance(run, dict) or not run.get("run_id"):
        raise RegistryError("Run manifest must contain a run_id")

    registry_file = Path(registry_path)
    registry = _read_registry(registry_file)
    if version in registry["models"]:
        raise RegistryError(f"Model version already exists: {version}")
    entry = {
        "version": version,
        "status": "candidate",
        "checkpoint": str(checkpoint_path),
        "checkpoint_sha256": sha256_file(checkpoint_path),
        "evaluation_report": str(report_path),
        "evaluation_sha256": sha256_file(report_path),
        "run_manifest": str(run_path),
        "run_id": run["run_id"],
        "registered_at": datetime.now(timezone.utc).isoformat(),
        "metrics": metrics,
    }
    registry["models"][version] = entry
    _write_registry(registry_file, registry)
    return entry


def promote_candidate(version: str, registry_path: str | Path = "artifacts/model_registry.json") -> dict[str, Any]:
    """Promote a registered, integrity-checked candidate to active production."""
    path = Path(registry_path)
    registry = _read_registry(path)
    candidate = registry["models"].get(version)
    if candidate is None:
        raise RegistryError(f"Unknown model version: {version}")
    if candidate.get("status") != "candidate":
        raise RegistryError("Only a candidate model can be promoted")
    checkpoint = Path(candidate["checkpoint"])
    report = Path(candidate["evaluation_report"])
    if not checkpoint.is_file() or sha256_file(checkpoint) != candidate["checkpoint_sha256"]:
        raise RegistryError("Checkpoint is missing or its SHA-256 has changed")
    if not report.is_file() or sha256_file(report) != candidate["evaluation_sha256"]:
        raise RegistryError("Evaluation report is missing or has changed")
    report_data = json.loads(report.read_text(encoding="utf-8"))
    if report_data.get("passed") is not True:
        raise RegistryError("Evaluation gate is no longer passing")

    old_active = registry.get("active_version")
    if old_active and old_active in registry["models"]:
        registry["models"][old_active]["status"] = "retained"
        registry["previous_version"] = old_active
    candidate["status"] = "active"
    candidate["promoted_at"] = datetime.now(timezone.utc).isoformat()
    registry["active_version"] = version
    _write_registry(path, registry)
    return {"active_version": version, "previous_version": registry.get("previous_version")}


def rollback(registry_path: str | Path = "artifacts/model_registry.json") -> dict[str, Any]:
    """Switch active pointer to the retained previous version; no weights are changed."""
    path = Path(registry_path)
    registry = _read_registry(path)
    previous = registry.get("previous_version")
    current = registry.get("active_version")
    if not previous or previous not in registry["models"]:
        raise RegistryError("No previous model version is available for rollback")
    if current and current in registry["models"]:
        registry["models"][current]["status"] = "retained"
    registry["models"][previous]["status"] = "active"
    registry["active_version"] = previous
    registry["previous_version"] = current
    _write_registry(path, registry)
    return {"active_version": previous, "previous_version": current}


def list_models(registry_path: str | Path = "artifacts/model_registry.json") -> dict[str, Any]:
    """Return the registry state without modifying it."""
    return _read_registry(Path(registry_path))
