"""One-command AI improvement loop: validate, train, benchmark, and report.

This is an experiment runner, not an autonomous model promoter. It never changes
the active registry pointer and never trains on user conversations.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

import torch

from ai_platform.config import load_json, validate_model_config, validate_training_config
from ai_platform.datasets import inspect_jsonl
from ai_platform.pipeline import train_candidate
from src.benchmark import evaluate_generation, load_benchmark
from src.model import TinyGPT
from src.tokenizer_factory import tokenizer_from_checkpoint


def _write_json(path: Path, value: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
                         encoding="utf-8")
    temporary.replace(path)


def _sha256(path: str | Path) -> str:
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def run_autopilot(model_config_path: str, training_config_path: str,
                  benchmark_path: str, output_dir: str | Path,
                  steps: int | None = None, revision: str | None = None,
                  max_new_tokens: int = 96) -> dict:
    """Run preflight, isolated candidate training, task benchmark and report."""
    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=False)

    model_config = load_json(model_config_path)
    training_config = load_json(training_config_path)
    validate_model_config(model_config)
    validate_training_config(training_config)
    if steps is not None:
        if isinstance(steps, bool) or steps < 1 or steps > 5000:
            raise ValueError("--steps must be between 1 and 5000")
        training_config["steps"] = steps
        # Keep smoke runs valid when their requested step count is below the
        # full experiment's configured warmup length.
        configured_warmup = training_config.get("warmup_steps", 0)
        training_config["warmup_steps"] = min(configured_warmup, max(0, steps - 1))
    benchmark_rows = load_benchmark(benchmark_path)
    dataset_summaries = [inspect_jsonl(path) for path in training_config["datasets"]]
    heldout_path = training_config.get("held_out_evaluation")
    if not isinstance(heldout_path, str) or not heldout_path:
        raise ValueError("training config must define held_out_evaluation")
    heldout_summary = inspect_jsonl(heldout_path)

    # Keep every output from this run together and preserve the exact effective config.
    training_config["checkpoint_root"] = str(output / "checkpoints")
    training_config["run_root"] = str(output / "runs")
    effective_config_path = output / "effective-training-config.json"
    _write_json(effective_config_path, training_config)

    candidate = train_candidate(
        model_config_path=model_config_path,
        training_config_path=str(effective_config_path),
        output_root=training_config["run_root"],
        revision=revision,
    )

    device = "cuda" if torch.cuda.is_available() else "cpu"
    checkpoint_path = Path(candidate["checkpoint"])
    checkpoint = torch.load(checkpoint_path, map_location=device, weights_only=False)
    tokenizer = tokenizer_from_checkpoint(checkpoint)
    architecture = dict(checkpoint["config"])
    architecture.pop("vocab_size", None)
    model = TinyGPT(tokenizer.vocab_size, **architecture).to(device)
    model.load_state_dict(checkpoint["model"])
    task_metrics = evaluate_generation(
        model, tokenizer, benchmark_rows, device=device, max_new_tokens=max_new_tokens
    )

    report = {
        "schema_version": 1,
        "status": "review_required",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "revision": revision,
        "candidate": candidate,
        "training_config": str(effective_config_path),
        "training_config_sha256": _sha256(effective_config_path),
        "datasets": dataset_summaries,
        "held_out_dataset": heldout_summary,
        "benchmark": {
            "path": str(benchmark_path),
            "sha256": _sha256(benchmark_path),
            "metrics": task_metrics,
        },
        "safety": {
            "auto_promotion": False,
            "active_model_changed": False,
            "user_conversations_used": False,
            "note": "Candidate is isolated. Human review is required before any registry action.",
        },
        "limitations": (
            "A successful run means the configured experiment completed and produced diagnostic "
            "metrics. It does not prove factual accuracy, semantic correctness, broad reasoning, "
            "safety, or production readiness. The starter benchmark is small and lexical metrics "
            "must be supplemented with expert-reviewed evaluation."
        ),
    }
    report_path = output / "autopilot-report.json"
    _write_json(report_path, report)
    report["report_path"] = str(report_path)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-config", default="configs/model.instruction.json")
    parser.add_argument("--training-config", default="configs/training.instruction.json")
    parser.add_argument("--benchmark", default="data/benchmark.smoke.v1.jsonl")
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--steps", type=int, default=None,
                        help="Override configured steps (1..5000); use a small value for smoke runs")
    parser.add_argument("--revision", default=None, help="Git commit SHA or release label")
    parser.add_argument("--max-new-tokens", type=int, default=96)
    args = parser.parse_args()
    result = run_autopilot(
        args.model_config, args.training_config, args.benchmark, args.output_dir,
        steps=args.steps, revision=args.revision, max_new_tokens=args.max_new_tokens,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    print("\nAutopilot finished. Candidate is NOT active; review the report before any promotion.")


if __name__ == "__main__":
    main()
