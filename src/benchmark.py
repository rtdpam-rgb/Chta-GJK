"""Task-level evaluation for instruction-tuned Chta GJK candidates.

This lightweight benchmark reports normalized exact match and token F1.
It is a smoke-test signal, not a substitute for expert factual/safety review.
"""
from __future__ import annotations

import json
import re
import string
from collections import Counter, defaultdict
from pathlib import Path

import torch

from src.tokenizer_factory import decode_generated


def load_benchmark(path: str | Path) -> list[dict[str, str]]:
    rows = []
    with Path(path).open(encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, 1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON in {path}:{line_number}: {exc}") from exc
            if not isinstance(row, dict):
                raise ValueError(f"{path}:{line_number}: expected an object")
            for key in ("prompt", "reference", "category"):
                if not isinstance(row.get(key), str) or not row[key].strip():
                    raise ValueError(f"{path}:{line_number}: '{key}' must be non-empty text")
            rows.append({key: row[key].strip() for key in ("prompt", "reference", "category")})
    if not rows:
        raise ValueError(f"Benchmark dataset is empty: {path}")
    return rows


def normalize_answer(text: str) -> str:
    text = text.casefold().strip()
    text = text.translate(str.maketrans("", "", string.punctuation + "।॥"))
    return re.sub(r"\s+", " ", text).strip()


def token_f1(prediction: str, reference: str) -> float:
    predicted = normalize_answer(prediction).split()
    expected = normalize_answer(reference).split()
    if not predicted or not expected:
        return float(predicted == expected)
    overlap = sum((Counter(predicted) & Counter(expected)).values())
    if not overlap:
        return 0.0
    precision, recall = overlap / len(predicted), overlap / len(expected)
    return 2 * precision * recall / (precision + recall)


@torch.no_grad()
def evaluate_generation(model, tokenizer, rows, device="cpu",
                        max_new_tokens=96) -> dict:
    """Greedy-decode each prompt and report aggregate/category answer metrics."""
    if max_new_tokens < 1:
        raise ValueError("max_new_tokens must be positive")
    model.eval()
    results = []
    for row in rows:
        encoded = tokenizer.encode(row["prompt"])
        if not encoded:
            raise ValueError("Benchmark prompts must encode to at least one token")
        context = encoded[-model.block_size:]
        input_ids = torch.tensor([context], dtype=torch.long, device=device)
        generated = model.generate(input_ids, max_new_tokens=max_new_tokens,
                                   temperature=1.0, top_k=1, greedy=True)
        answer = decode_generated(tokenizer, generated[0].tolist()[len(context):])
        answer = answer.split("<|user|>", 1)[0].strip()
        exact = float(normalize_answer(answer) == normalize_answer(row["reference"]))
        f1 = token_f1(answer, row["reference"])
        results.append({"category": row["category"], "exact_match": exact,
                        "token_f1": f1, "prediction": answer})
    grouped = defaultdict(list)
    for result in results:
        grouped[result["category"]].append(result)
    categories = {
        category: {
            "examples": len(items),
            "exact_match": sum(item["exact_match"] for item in items) / len(items),
            "token_f1": sum(item["token_f1"] for item in items) / len(items),
        }
        for category, items in sorted(grouped.items())
    }
    return {
        "examples": len(results),
        "exact_match": sum(item["exact_match"] for item in results) / len(results),
        "token_f1": sum(item["token_f1"] for item in results) / len(results),
        "categories": categories,
        "predictions": results,
        "limitations": (
            "Greedy exact match and whitespace token F1 are coarse lexical metrics. "
            "They do not establish semantic correctness, factual reliability, reasoning, "
            "safety, or production readiness; review examples manually."
        ),
    }
