"""Dataset inspection and JSONL validation for reproducible training inputs."""
from __future__ import annotations
import hashlib
import json
from pathlib import Path
from typing import Any

class DatasetError(ValueError):
    """Raised when a dataset is malformed or unsuitable for ingestion."""

def _record_payload(record, source, line_number):
    if "text" in record:
        text = record.get("text")
        if not isinstance(text, str) or not text.strip():
            raise DatasetError(f"{source}:{line_number}: 'text' must be a non-empty string")
        return "text", [text.strip()]
    if "instruction" in record or "output" in record:
        instruction, output = record.get("instruction"), record.get("output")
        if not isinstance(instruction, str) or not instruction.strip():
            raise DatasetError(f"{source}:{line_number}: 'instruction' must be a non-empty string")
        if not isinstance(output, str) or not output.strip():
            raise DatasetError(f"{source}:{line_number}: 'output' must be a non-empty string")
        extras = []
        for key in ("system", "input"):
            value = record.get(key, "")
            if not isinstance(value, str):
                raise DatasetError(f"{source}:{line_number}: '{key}' must be a string")
            if value.strip():
                extras.append(value.strip())
        return "instruction", [instruction.strip(), *extras, output.strip()]
    if "messages" in record:
        messages = record.get("messages")
        if not isinstance(messages, list) or len(messages) < 2:
            raise DatasetError(f"{source}:{line_number}: 'messages' must contain at least two turns")
        payload, roles = [], []
        for index, message in enumerate(messages):
            if not isinstance(message, dict) or message.get("role") not in {"system", "user", "assistant"}:
                raise DatasetError(f"{source}:{line_number}: messages[{index}] has an invalid role")
            content = message.get("content")
            if not isinstance(content, str) or not content.strip():
                raise DatasetError(f"{source}:{line_number}: messages[{index}].content must be non-empty")
            roles.append(message["role"])
            payload.append(content.strip())
        if "user" not in roles or "assistant" not in roles:
            raise DatasetError(f"{source}:{line_number}: messages must include user and assistant turns")
        return "messages", payload
    raise DatasetError(f"{source}:{line_number}: expected 'text', 'instruction'/'output', or 'messages' fields")

def inspect_jsonl(path: str | Path) -> dict[str, Any]:
    source = Path(path)
    digest = hashlib.sha256()
    count = characters = duplicates = 0
    seen = set()
    formats = set()
    try:
        with source.open("rb") as raw:
            for line_number, raw_line in enumerate(raw, 1):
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
                record_format, payload = _record_payload(record, source, line_number)
                formats.add(record_format)
                count += 1
                characters += sum(len(item) for item in payload)
                normalized = json.dumps(record, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
                if normalized in seen:
                    duplicates += 1
                seen.add(normalized)
    except FileNotFoundError as exc:
        raise DatasetError(f"Dataset file not found: {source}") from exc
    if count == 0:
        raise DatasetError(f"Dataset contains no usable records: {source}")
    return {"path": str(source), "records": count, "characters": characters,
            "format": next(iter(formats)) if len(formats) == 1 else "mixed",
            "duplicate_text_records": duplicates, "sha256": digest.hexdigest()}
