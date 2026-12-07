"""Train and evaluate immutable TinyGPT candidates (causal LM or instruction SFT)."""
from __future__ import annotations
import json
import math
import os
import random
from pathlib import Path
from typing import Any

from ai_platform.config import load_json, validate_model_config, validate_training_config
from ai_platform.datasets import inspect_jsonl
from ai_platform.experiments import create_run
from ai_platform.registry import sha256_file
from ai_platform.training import build_lr_scheduler, make_grad_scaler, train_accumulated_step
from src.evaluate import evaluate
from src.instruction_data import (
    load_instruction_examples, split_instruction_examples, build_instruction_windows,
    instruction_batch, evaluate_instruction_windows,
)
from src.model import TinyGPT
from src.tokenizer_factory import train_tokenizer, tokenizer_checkpoint_fields


def _atomic_json(path: Path, value: dict[str, Any]) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def _load_training_text(paths: list[str]) -> str:
    rows = []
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
                    raise ValueError(f"{dataset_path}:{line_number}: expected non-empty 'text' field for causal training")
                rows.append(text.strip())
    if not rows:
        raise ValueError("Training datasets contain no usable text")
    return "\n".join(rows)


def _example_text(examples):
    return "\n".join(item["prompt"] + item["completion"] for item in examples)


def train_candidate(model_config_path="configs/model.base.json",
                    training_config_path="configs/training.base.json",
                    output_root: str | Path | None=None,
                    revision: str | None=None) -> dict[str, Any]:
    """Train one isolated candidate; never promotes or overwrites an active model."""
    import torch
    model_config = load_json(model_config_path)
    training_config = load_json(training_config_path)
    validate_model_config(model_config)
    validate_training_config(training_config)
    evaluation_path = training_config.get("held_out_evaluation")
    if not isinstance(evaluation_path, str) or not evaluation_path:
        raise ValueError("training config must define held_out_evaluation")

    objective = training_config.get("objective", "causal")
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
    tokenizer_type = model_config.get("tokenizer", "unicode_character_v1")
    tokenizer_kind = "bpe" if tokenizer_type == "byte_bpe_v1" else "char"
    block_size = model_config["block_size"]

    if objective == "instruction":
        examples = load_instruction_examples(training_config["datasets"])
        train_examples, val_examples = split_instruction_examples(examples, seed=seed)
        heldout_examples = load_instruction_examples(evaluation_path)
        train_text = _example_text(train_examples)
        tokenizer_corpus = (train_text if tokenizer_kind == "bpe" else
                            _example_text(examples + heldout_examples))
        tokenizer = train_tokenizer(tokenizer_corpus, tokenizer_kind,
                                    model_config.get("tokenizer_vocab_size", 1024))
        train_data = build_instruction_windows(train_examples, tokenizer, block_size)
        val_data = build_instruction_windows(val_examples, tokenizer, block_size)
        heldout_data = build_instruction_windows(heldout_examples, tokenizer, block_size)
    else:
        text = _load_training_text(training_config["datasets"])
        if tokenizer_kind == "bpe":
            split_at = int(len(text) * 0.9)
            train_text, val_text = text[:split_at], text[split_at:]
            tokenizer = train_tokenizer(train_text, tokenizer_kind,
                                        model_config.get("tokenizer_vocab_size", 1024))
            train_data = torch.tensor(tokenizer.encode(train_text), dtype=torch.long)
            val_data = torch.tensor(tokenizer.encode(val_text), dtype=torch.long)
        else:
            tokenizer = train_tokenizer(text, tokenizer_kind,
                                        model_config.get("tokenizer_vocab_size", 1024))
            encoded = torch.tensor(tokenizer.encode(text), dtype=torch.long)
            split_at = int(encoded.numel() * 0.9)
            train_data, val_data = encoded[:split_at], encoded[split_at:]
        if len(train_data) <= block_size or len(val_data) <= block_size:
            raise ValueError("Training or validation split is too short for block_size")

    def batch(source):
        if objective == "instruction":
            return instruction_batch(source, training_config["batch_size"], device)
        starts = torch.randint(0, len(source) - block_size, (training_config["batch_size"],))
        x = torch.stack([source[start:start + block_size] for start in starts]).to(device)
        y = torch.stack([source[start + 1:start + block_size + 1] for start in starts]).to(device)
        return x, y

    @torch.no_grad()
    def estimate(model):
        model.eval()
        if objective == "instruction":
            train_metrics = evaluate_instruction_windows(model, train_data, device)
            val_metrics = evaluate_instruction_windows(model, val_data, device)
            result = {"train": train_metrics["loss"], "val": val_metrics["loss"],
                      "val_token_accuracy": val_metrics["token_accuracy"]}
        else:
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
    model = TinyGPT(tokenizer.vocab_size,
                    **{key: value for key, value in architecture.items() if key != "vocab_size"}).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=training_config["learning_rate"])
    accumulation = training_config.get("gradient_accumulation_steps", 1)
    precision = training_config.get("precision", "fp32")
    max_grad_norm = training_config.get("max_grad_norm", 1.0)
    scaler = make_grad_scaler(device, precision)
    scheduler = build_lr_scheduler(
        optimizer,
        total_steps=training_config["steps"],
        warmup_steps=training_config.get("warmup_steps", 0),
        schedule=training_config.get("lr_schedule", "cosine"),
        min_lr_ratio=training_config.get("min_lr_ratio", 0.1),
    )
    latest = None
    for step in range(1, training_config["steps"] + 1):
        train_accumulated_step(
            model=model,
            optimizer=optimizer,
            batch_fn=lambda: batch(train_data),
            device=device,
            gradient_accumulation_steps=accumulation,
            precision=precision,
            max_grad_norm=max_grad_norm,
            scaler=scaler,
        )
        scheduler.step()
        if step == 1 or step % training_config["eval_interval"] == 0 or step == training_config["steps"]:
            latest = estimate(model)

    checkpoint = {
        "model": model.state_dict(),
        "config": architecture,
        "training": {"steps": training_config["steps"], "data": ",".join(training_config["datasets"]),
                     "train_loss": latest["train"], "val_loss": latest["val"],
                     "seed": seed, "run_id": run_dir.name, "tokenizer": tokenizer_type,
                     "objective": objective, "gradient_accumulation_steps": accumulation,
                     "precision_requested": precision, "precision_effective": precision if device == "cuda" else "fp32",
                     "lr_schedule": training_config.get("lr_schedule", "cosine"),
                     "warmup_steps": training_config.get("warmup_steps", 0),
                     "final_learning_rate": optimizer.param_groups[0]["lr"]},
        **tokenizer_checkpoint_fields(tokenizer),
    }
    if tokenizer_type == "unicode_character_v1":
        checkpoint["vocab"] = tokenizer.vocab
    torch.save(checkpoint, checkpoint_path)

    if objective == "instruction":
        measured = evaluate_instruction_windows(model, heldout_data, device)
        metrics = {"loss": measured["loss"], "token_accuracy": measured["token_accuracy"],
                   "examples": len(heldout_examples), "tokens": measured["target_tokens"],
                   "perplexity": math.exp(measured["loss"]) if measured["loss"] < 700 else 1e304}
    else:
        metrics = evaluate(str(checkpoint_path), evaluation_path)
    finite_loss = math.isfinite(metrics["loss"])
    nonempty_evaluation = metrics["examples"] > 0 and metrics["tokens"] > 0
    passed = finite_loss and nonempty_evaluation
    report_metrics = {
        "loss": float(metrics["loss"]),
        "perplexity": float(metrics.get("perplexity", math.exp(metrics["loss"]) if metrics["loss"] < 700 else 1e304)),
        "examples": int(metrics["examples"]), "tokens": int(metrics["tokens"]),
        "train_loss": float(latest["train"]), "validation_loss": float(latest["val"]),
    }
    if "token_accuracy" in metrics:
        report_metrics["assistant_token_accuracy"] = float(metrics["token_accuracy"])
    if "val_token_accuracy" in latest:
        report_metrics["validation_assistant_token_accuracy"] = float(latest["val_token_accuracy"])
    report = {
        "schema_version": 1, "passed": passed, "objective": objective, "tokenizer": tokenizer_type,
        "gates": {"finite_held_out_loss": finite_loss, "nonempty_held_out_evaluation": nonempty_evaluation},
        "metrics": report_metrics,
        "limitations": "Passing confirms only that held-out next-token evaluation completed with finite loss and target tokens. It does not establish factual accuracy, broad reasoning, instruction following, safety, or production readiness. Metrics are tokenizer- and objective-dependent.",
    }
    _atomic_json(report_path, report)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest.update({
        "status": "evaluated" if passed else "evaluation_failed", "objective": objective,
        "tokenizer": tokenizer_type, "metrics": report_metrics,
        "held_out_dataset": inspect_jsonl(evaluation_path),
        "checkpoint": {"path": str(checkpoint_path), "sha256": sha256_file(checkpoint_path)},
        "evaluation_report": {"path": str(report_path), "sha256": sha256_file(report_path), "passed": passed},
        "notes": "Candidate training and held-out evaluation completed. Promotion is a separate manual action.",
    })
    _atomic_json(manifest_path, manifest)
    return {"run_manifest": str(manifest_path), "checkpoint": str(checkpoint_path),
            "evaluation_report": str(report_path), "passed": passed,
            "metrics": report_metrics, "tokenizer": tokenizer_type, "objective": objective}
