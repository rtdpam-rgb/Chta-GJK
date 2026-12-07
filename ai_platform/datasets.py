"""Dataset inspection and JSONL validation for reproducible training inputs."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any


class DatasetError(ValueError):
    """Raised when a dataset is malformed or unsuitable for ingestion."""


def inspect_jsonl(path: str | Path) -> dict[str, Any]:
    source = Path(path)
    digest = hashlib.sha256()
    count = 0
    characters = 0
    seen: set[str] = set()
    duplicates = 0

    try:
        with source.open("rb") as raw:
            for line_number, raw_line in enumerate(raw, start=1):
                digest.update(raw_line)
                try:
                    line = raw_line.decode("utf-8")
                except UnicodeDecodeError as exc:
                    raise DatasetError(f"{source}:{line_number}: file is not valid UTF-8") from exc
                if not line.strip():
                    continue
                try:
                    record = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise DatasetError(f"{source}:{line_number}: invalid JSON ({exc.msg})") from exc
                if not isinstance(record, dict):
                    raise DatasetError(f"{source}:{line_number}: each record must be a JSON object")
                text = record.get("text")
                if not isinstance(text, str) or not text.strip():
                    raise DatasetError(f"{source}:{line_number}: 'text' must be a non-empty string")
                count += 1
                characters += len(text)
                normalized = text.strip()
                if normalized in seen:
                    duplicates += 1
                seen.add(normalized)
    except FileNotFoundError as exc:
        raise DatasetError(f"Dataset file not found: {source}") from exc

    if count == 0:
        raise DatasetError(f"Dataset contains no usable records: {source}")
    return {
        "path": str(source),
        "records": count,
        "characters": characters,
        "duplicate_text_records": duplicates,
        "sha256": digest.hexdigest(),
    }
