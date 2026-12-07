"""Reusable training runtime: gradient accumulation, AMP and LR scheduling.

The runtime is deliberately independent of dataset/model details. Candidate training
can supply any batch function returning (inputs, targets).
"""
from __future__ import annotations

import math
from typing import Callable

import torch


def build_lr_scheduler(
    optimizer: torch.optim.Optimizer,
    total_steps: int,
    warmup_steps: int = 0,
    schedule: str = "cosine",
    min_lr_ratio: float = 0.1,
):
    """Build a step-based warmup + cosine/constant LR scheduler."""
    if isinstance(total_steps, bool) or total_steps < 1:
        raise ValueError("total_steps must be a positive integer")
    if isinstance(warmup_steps, bool) or not 0 <= warmup_steps < total_steps:
        raise ValueError("warmup_steps must be in [0, total_steps)")
    if schedule not in {"cosine", "constant"}:
        raise ValueError("schedule must be 'cosine' or 'constant'")
    if not isinstance(min_lr_ratio, (int, float)) or isinstance(min_lr_ratio, bool):
        raise ValueError("min_lr_ratio must be a number in [0, 1]")
    if not 0 <= min_lr_ratio <= 1:
        raise ValueError("min_lr_ratio must be in [0, 1]")

    def multiplier(step: int) -> float:
        if warmup_steps and step < warmup_steps:
            return float(step + 1) / float(warmup_steps)
        if schedule == "constant":
            return 1.0
        decay_steps = max(1, total_steps - warmup_steps)
        progress = min(1.0, max(0.0, (step - warmup_steps) / decay_steps))
        cosine = 0.5 * (1.0 + math.cos(math.pi * progress))
        return min_lr_ratio + (1.0 - min_lr_ratio) * cosine

    return torch.optim.lr_scheduler.LambdaLR(optimizer, multiplier)


def make_grad_scaler(device: str | torch.device, precision: str = "fp32"):
    """Create one persistent GradScaler for a complete training run."""
    device = torch.device(device)
    if precision not in {"fp32", "fp16", "bf16"}:
        raise ValueError("precision must be fp32, fp16 or bf16")
    enabled = device.type == "cuda" and precision == "fp16"
    return torch.cuda.amp.GradScaler(enabled=enabled)


def train_accumulated_step(
    model: torch.nn.Module,
    optimizer: torch.optim.Optimizer,
    batch_fn: Callable[[], tuple[torch.Tensor, torch.Tensor]],
    device: str | torch.device,
    gradient_accumulation_steps: int = 1,
    precision: str = "fp32",
    max_grad_norm: float = 1.0,
    scaler=None,
) -> float:
    """Run one optimizer step over one or more micro-batches."""
    if isinstance(gradient_accumulation_steps, bool) or gradient_accumulation_steps < 1:
        raise ValueError("gradient_accumulation_steps must be a positive integer")
    if precision not in {"fp32", "fp16", "bf16"}:
        raise ValueError("precision must be fp32, fp16 or bf16")
    if not isinstance(max_grad_norm, (int, float)) or max_grad_norm <= 0:
        raise ValueError("max_grad_norm must be positive")

    device = torch.device(device)
    use_amp = device.type == "cuda" and precision != "fp32"
    amp_dtype = torch.float16 if precision == "fp16" else torch.bfloat16
    if use_amp and precision == "bf16" and not torch.cuda.is_bf16_supported():
        raise RuntimeError("bf16 precision was requested but this CUDA device does not support it")
    if scaler is None:
        scaler = make_grad_scaler(device, precision)

    model.train()
    optimizer.zero_grad(set_to_none=True)
    total_loss = 0.0

    for _ in range(gradient_accumulation_steps):
        inputs, targets = batch_fn()
        with torch.autocast(
            device_type=device.type,
            dtype=amp_dtype,
            enabled=use_amp,
        ):
            _, loss = model(inputs, targets)
            if loss is None:
                raise RuntimeError("model did not return a training loss")
            scaled_loss = loss / gradient_accumulation_steps

        if scaler.is_enabled():
            scaler.scale(scaled_loss).backward()
        else:
            scaled_loss.backward()
        total_loss += float(loss.detach().float().item())

    if scaler.is_enabled():
        scaler.unscale_(optimizer)
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_grad_norm)
    if scaler.is_enabled():
        scaler.step(optimizer)
        scaler.update()
    else:
        optimizer.step()

    return total_loss / gradient_accumulation_steps
