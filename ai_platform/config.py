"""Load and validate model/training configuration without ML dependencies."""
from __future__ import annotations
import json
from pathlib import Path
from typing import Any

class ConfigError(ValueError):
    """Raised when a platform configuration is invalid."""

def load_json(path: str | Path) -> dict[str, Any]:
    source = Path(path)
    try:
        value = json.loads(source.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise ConfigError(f"Configuration file not found: {source}") from exc
    except json.JSONDecodeError as exc:
        raise ConfigError(f"Invalid JSON in {source}:{exc.lineno}: {exc.msg}") from exc
    if not isinstance(value, dict):
        raise ConfigError(f"Configuration root must be a JSON object: {source}")
    return value

def validate_model_config(config: dict[str, Any]) -> None:
    for key in ("block_size", "n_embd", "n_head", "n_layer"):
        value = config.get(key)
        if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
            raise ConfigError(f"{key} must be a positive integer")
    if config["n_embd"] % config["n_head"] != 0:
        raise ConfigError("n_embd must be divisible by n_head")
    dropout = config.get("dropout", 0.1)
    if isinstance(dropout, bool) or not isinstance(dropout, (int, float)) or not 0 <= dropout < 1:
        raise ConfigError("dropout must be a number in [0, 1)")
    tokenizer = config.get("tokenizer", "unicode_character_v1")
    if tokenizer not in {"unicode_character_v1", "byte_bpe_v1"}:
        raise ConfigError("tokenizer must be unicode_character_v1 or byte_bpe_v1")
    vocab_size = config.get("tokenizer_vocab_size", 1024)
    if isinstance(vocab_size, bool) or not isinstance(vocab_size, int) or vocab_size < 256:
        raise ConfigError("tokenizer_vocab_size must be an integer >= 256")

def validate_training_config(config: dict[str, Any]) -> None:
    for key in ("steps", "batch_size", "eval_interval", "eval_iters", "seed"):
        value = config.get(key)
        if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
            raise ConfigError(f"{key} must be a positive integer")
    learning_rate = config.get("learning_rate")
    if isinstance(learning_rate, bool) or not isinstance(learning_rate, (int, float)) or learning_rate <= 0:
        raise ConfigError("learning_rate must be a positive number")
    objective = config.get("objective", "causal")
    if objective not in {"causal", "instruction"}:
        raise ConfigError("objective must be causal or instruction")
    datasets = config.get("datasets")
    if not isinstance(datasets, list) or not datasets or not all(isinstance(item, str) and item for item in datasets):
        raise ConfigError("datasets must be a non-empty list of file paths")

    accumulation = config.get("gradient_accumulation_steps", 1)
    if isinstance(accumulation, bool) or not isinstance(accumulation, int) or accumulation < 1:
        raise ConfigError("gradient_accumulation_steps must be a positive integer")
    warmup = config.get("warmup_steps", 0)
    if isinstance(warmup, bool) or not isinstance(warmup, int) or warmup < 0 or warmup >= config["steps"]:
        raise ConfigError("warmup_steps must be an integer in [0, steps)")
    schedule = config.get("lr_schedule", "cosine")
    if schedule not in {"cosine", "constant"}:
        raise ConfigError("lr_schedule must be cosine or constant")
    min_lr_ratio = config.get("min_lr_ratio", 0.1)
    if isinstance(min_lr_ratio, bool) or not isinstance(min_lr_ratio, (int, float)) or not 0 <= min_lr_ratio <= 1:
        raise ConfigError("min_lr_ratio must be a number in [0, 1]")
    precision = config.get("precision", "fp32")
    if precision not in {"fp32", "fp16", "bf16"}:
        raise ConfigError("precision must be fp32, fp16 or bf16")
    max_grad_norm = config.get("max_grad_norm", 1.0)
    if isinstance(max_grad_norm, bool) or not isinstance(max_grad_norm, (int, float)) or max_grad_norm <= 0:
        raise ConfigError("max_grad_norm must be a positive number")
