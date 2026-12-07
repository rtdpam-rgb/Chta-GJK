"""Train and evaluate an immutable TinyGPT candidate from platform configs."""
from __future__ import annotations
import json
import math
import os
import random
from pathlib import Path
from typing import Any

from ai_platform.config import load_json, validate_model_config, validate_training_config
from ai_platform.experiments import create_run
from ai_platform.registry import sha256_file
from src.evaluate import evaluate
from src.model import TinyGPT
from src.tokenizer_factory import train_tokenizer, tokenizer_checkpoint_fields


def _atomic_json(path: Path, value: dict[str, Any]) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def _load_training_text(paths: list[str]) -> str:
    rows: list[str] = []
    for dataset_path in paths:
        with Path(dataset_path).open(encoding="utf-8") as handle:
            for line_number, line in enumerate(handle, 1):
                if not line.strip():
                    continue
                try:
                    record = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise ValueError(f"Invalid JSON in {dataset_path}:{line_number}: {exc}") from exc
                text = record.get("text") if isinstance(record, dict) else None
                if not isinstance(text, str) or not text.strip():
                    raise ValueError(f"{dataset_path}:{line_number}: 'text' must be a non-empty string")
                rows.append(text.strip())
    if not rows:
        raise ValueError("Training datasets contain no usable text")
    return "\n".join(rows)


def train_candidate(model_config_path="configs/model.base.json",
                    training_config_path="configs/training.base.json",
                    output_root: str | Path | None=None,
                    revision: str | None=None) -> dict[str, Any]:
    """Train one isolated candidate, evaluate it, and return artifact paths."""
    import torch
    model_config = load_json(model_config_path)
    training_config = load_json(training_config_path)
    validate_model_config(model_config)
    validate_training_config(training_config)
    evaluation_path = training_config.get("held_out_evaluation")
    if not isinstance(evaluation_path, str) or not evaluation_path:
        raise ValueError("training config must define held_out_evaluation")

    run_root = Path(output_root or training_config.get("run_root", "runs"))
    checkpoint_root = Path(training_config.get("checkpoint_root", "artifacts/checkpoints"))
    manifest_path = create_run(training_config_path, training_config["datasets"], run_root, revision)
    run_dir = manifest_path.parent
    checkpoint_root.mkdir(parents=True, exist_ok=True)
    checkpoint_path = checkpoint_root / f"{run_dir.name}.pt"
    report_path = run_dir / "evaluation.json"
    if checkpoint_path.exists() or report_path.exists():
        raise FileExistsError("Candidate artifact already exists; refusing to overwrite it")

    seed = training_config["seed"]
    torch.manual_seed(seed)
    random.seed(seed)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    text = _load_training_text(training_config["datasets"])
    tokenizer_type = model_config.get("tokenizer", "unicode_character_v1")
    tokenizer_kind = "bpe" if tokenizer_type == "byte_bpe_v1" else "char"
    block_size = model_config["block_size"]
    if tokenizer_kind == "bpe":
        # Fit merge statistics only on the training prefix. Byte fallback
        # keeps held-out validation text encodable without tokenizer leakage.
        split_at = int(len(text) * 0.9)
        train_text, val_text = text[:split_at], text[split_at:]
        tokenizer = train_tokenizer(train_text, tokenizer_kind, model_config.get("tokenizer_vocab_size", 1024))
        train_data = torch.tensor(tokenizer.encode(train_text), dtype=torch.long)
        val_data = torch.tensor(tokenizer.encode(val_text), dtype=torch.long)
    else:
        tokenizer = train_tokenizer(text, tokenizer_kind, model_config.get("tokenizer_vocab_size", 1024))
        encoded = torch.tensor(tokenizer.encode(text), dtype=torch.long)
        split_at = int(encoded.numel() * 0.9)
        train_data, val_data = encoded[:split_at], encoded[split_at:]
    if len(train_data) <= block_size or len(val_data) <= block_size:
        raise ValueError("Training or validation split is too short for block_size")
    if len(train_data) <= block_size or len(val_data) <= block_size:
        raise ValueError("Train or validation split is too short for block_size")

    def batch(source):
        starts = torch.randint(0, len(source) - block_size, (training_config["batch_size"],))
        x = torch.stack([source[start:start + block_size] for start in starts]).to(device)
        y = torch.stack([source[start + 1:start + block_size + 1] for start in starts]).to(device)
        return x, y

    @torch.no_grad()
    def estimate(model):
        model.eval()
        result = {}
        for label, source in (("train", train_data), ("val", val_data)):
            losses = torch.zeros(training_config["eval_iters"])
            for index in range(training_config["eval_iters"]):
                x, y = batch(source)
                _, loss = model(x, y)
                losses[index] = loss.item()
            result[label] = float(losses.mean().item())
        model.train()
        return result

    architecture = {key: model_config[key] for key in ("block_size", "n_embd", "n_head", "n_layer")}
    architecture["dropout"] = model_config.get("dropout", 0.1)
    architecture["vocab_size"] = tokenizer.vocab_size
    model = TinyGPT(tokenizer.vocab_size, **{k: v for k, v in architecture.items() if k != "vocab_size"}).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=training_config["learning_rate"])
    latest = None
    for step in range(1, training_config["steps"] + 1):
        x, y = batch(train_data)
        _, loss = model(x, y)
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        if step == 1 or step % training_config["eval_interval"] == 0 or step == training_config["steps"]:
            latest = estimate(model)

    if checkpoint_path.exists():
        raise FileExistsError(f"Refusing to overwrite checkpoint: {checkpoint_path}")
    checkpoint = {
        "model": model.state_dict(),
        "config": architecture,
        "training": {"steps": training_config["steps"], "data": ",".join(training_config["datasets"]),
                     "train_loss": latest["train"], "val_loss": latest["val"],
                     "seed": seed, "run_id": run_dir.name, "tokenizer": tokenizer_type},
        **tokenizer_checkpoint_fields(tokenizer),
    }
    if tokenizer_type == "unicode_character_v1":
        checkpoint["vocab"] = tokenizer.vocab
    torch.save(checkpoint, checkpoint_path)

    metrics = evaluate(str(checkpoint_path), evaluation_path)
    finite_loss = math.isfinite(metrics["loss"])
    nonempty_evaluation = metrics["examples"] > 0 and metrics["tokens"] > 0
    passed = finite_loss and nonempty_evaluation
    report = {
        "schema_version": 1, "passed": passed, "tokenizer": tokenizer_type,
        "gates": {"finite_token_loss": finite_loss, "nonempty_held_out_evaluation": nonempty_evaluation},
        "metrics": {"loss": float(metrics["loss"]),
                    "perplexity": float(metrics["perplexity"]) if math.isfinite(metrics["perplexity"]) else 1e308,
                    "examples": int(metrics["examples"]), "tokens": int(metrics["tokens"]),
                    "train_loss": float(latest["train"]), "validation_loss": float(latest["val"])},
        "limitations": "Passing means only that held-out next-token evaluation completed with finite loss. Loss and perplexity are tokenizer-dependent and not directly comparable across tokenizers. This does not establish factual accuracy, instruction following, safety, or production readiness.",
    }
    _atomic_json(report_path, report)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest.update({"status": "evaluated" if passed else "evaluation_failed",
                     "metrics": report["metrics"], "tokenizer": tokenizer_type,
                     "checkpoint": {"path": str(checkpoint_path), "sha256": sha256_file(checkpoint_path)},
                     "evaluation_report": {"path": str(report_path), "sha256": sha256_file(report_path), "passed": passed},
                     "notes": "Candidate training and held-out next-token evaluation completed. Promotion is a separate manual action."})
    _atomic_json(manifest_path, manifest)
    return {"run_manifest": str(manifest_path), "checkpoint": str(checkpoint_path),
            "evaluation_report": str(report_path), "passed": passed,
            "metrics": report["metrics"], "tokenizer": tokenizer_type}
