"""Validated instruction examples and assistant-only supervised training windows."""
from __future__ import annotations
import json
import random
from pathlib import Path
from typing import Iterable

def _required_text(value, field, path, line_number):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{path}:{line_number}: {field} must be a non-empty string")
    return value.strip()

def _render_messages(messages, path, line_number):
    if not isinstance(messages, list) or len(messages) < 2:
        raise ValueError(f"{path}:{line_number}: messages must contain at least a user and assistant turn")
    history, examples, saw_user = [], [], False
    for index, message in enumerate(messages):
        if not isinstance(message, dict):
            raise ValueError(f"{path}:{line_number}: messages[{index}] must be an object")
        role = message.get("role")
        if role not in {"system", "user", "assistant"}:
            raise ValueError(f"{path}:{line_number}: messages[{index}].role is unsupported")
        content = _required_text(message.get("content"), f"messages[{index}].content", path, line_number)
        if role == "assistant":
            if not saw_user:
                raise ValueError(f"{path}:{line_number}: assistant turn must follow a user turn")
            prompt = "".join(f"<|{item_role}|>\n{item_content}\n" for item_role, item_content in history)
            prompt += "<|assistant|>\n"
            examples.append({"prompt": prompt, "completion": content + "\n"})
        elif role == "user":
            saw_user = True
        history.append((role, content))
    if not examples:
        raise ValueError(f"{path}:{line_number}: messages contains no assistant response")
    return examples

def load_instruction_examples(paths: str | Iterable[str]):
    path_list = paths.split(",") if isinstance(paths, str) else list(paths)
    examples = []
    for raw_path in path_list:
        path = str(raw_path).strip()
        if not path:
            continue
        with Path(path).open(encoding="utf-8") as handle:
            for line_number, line in enumerate(handle, 1):
                if not line.strip():
                    continue
                try:
                    record = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise ValueError(f"Invalid JSON in {path}:{line_number}: {exc}") from exc
                if not isinstance(record, dict):
                    raise ValueError(f"{path}:{line_number}: each record must be a JSON object")
                if "messages" in record:
                    examples.extend(_render_messages(record["messages"], path, line_number))
                    continue
                instruction = _required_text(record.get("instruction"), "instruction", path, line_number)
                output = _required_text(record.get("output"), "output", path, line_number)
                system, extra_input = record.get("system", ""), record.get("input", "")
                if not isinstance(system, str) or not isinstance(extra_input, str):
                    raise ValueError(f"{path}:{line_number}: system and input must be strings")
                prompt = (f"<|system|>\n{system.strip()}\n" if system.strip() else "")
                prompt += f"<|user|>\n{instruction}"
                if extra_input.strip():
                    prompt += f"\n\nInput:\n{extra_input.strip()}"
                prompt += "\n<|assistant|>\n"
                examples.append({"prompt": prompt, "completion": output + "\n"})
    if not examples:
        raise ValueError("Instruction dataset is empty; expected instruction/output or messages JSONL records.")
    return examples

def split_instruction_examples(examples, validation_fraction=0.1, seed=1337):
    if len(examples) < 2:
        raise ValueError("Instruction training needs at least two examples for a held-out split.")
    if not 0 < validation_fraction < 1:
        raise ValueError("validation_fraction must be between 0 and 1")
    indices = list(range(len(examples)))
    random.Random(seed).shuffle(indices)
    count = max(1, min(len(examples) - 1, round(len(examples) * validation_fraction)))
    held_out = set(indices[:count])
    return ([item for i, item in enumerate(examples) if i not in held_out],
            [item for i, item in enumerate(examples) if i in held_out])

def build_instruction_windows(examples, tokenizer, block_size):
    import torch
    if block_size < 2:
        raise ValueError("block_size must be at least 2")
    windows = []
    for example in examples:
        prompt_ids = tokenizer.encode(example["prompt"])
        all_ids = tokenizer.encode(example["prompt"] + example["completion"])
        if all_ids[:len(prompt_ids)] != prompt_ids:
            raise ValueError("Tokenizer merges across prompt/completion boundary.")
        completion_length = len(all_ids) - len(prompt_ids)
        if completion_length <= 0:
            continue
        # Short answers use one window with as much prompt context as fits.
        # Long answers are covered in overlapping-context chunks so early
        # assistant tokens are not silently discarded by right truncation.
        target_chunk = completion_length if completion_length <= block_size + 1 else max(1, block_size // 2)
        for target_start in range(len(prompt_ids), len(all_ids), target_chunk):
            target_end = min(len(all_ids), target_start + target_chunk)
            target_count = target_end - target_start
            context_budget = block_size + 1 - target_count
            window_start = max(0, target_start - context_budget)
            ids = all_ids[window_start:target_end]
            labels = [token if target_start <= window_start + offset < target_end else -100
                      for offset, token in enumerate(ids)]
            x, y = ids[:-1], labels[1:]
            if not any(token != -100 for token in y):
                continue
            x += [0] * (block_size - len(x))
            y += [-100] * (block_size - len(y))
            windows.append((torch.tensor(x, dtype=torch.long), torch.tensor(y, dtype=torch.long)))
    if not windows:
        raise ValueError("No instruction examples fit block_size with assistant target tokens.")
    return windows

def instruction_batch(windows, batch_size, device):
    import torch
    if batch_size < 1:
        raise ValueError("batch_size must be positive")
    indices = torch.randint(0, len(windows), (batch_size,)).tolist()
    return (torch.stack([windows[i][0] for i in indices]).to(device),
            torch.stack([windows[i][1] for i in indices]).to(device))

def evaluate_instruction_windows(model, windows, device, batch_size=16):
    import torch
    import torch.nn.functional as F
    model.eval()
    total_loss = total_correct = total_tokens = 0
    for start in range(0, len(windows), batch_size):
        subset = windows[start:start + batch_size]
        x = torch.stack([item[0] for item in subset]).to(device)
        y = torch.stack([item[1] for item in subset]).to(device)
        with torch.no_grad():
            logits, _ = model(x)
        mask = y.ne(-100)
        count = int(mask.sum().item())
        if not count:
            continue
        loss_sum = F.cross_entropy(logits.reshape(-1, logits.size(-1)), y.reshape(-1),
                                   ignore_index=-100, reduction="sum")
        total_loss += float(loss_sum.item())
        total_correct += int(((logits.argmax(dim=-1) == y) & mask).sum().item())
        total_tokens += count
    model.train()
    if not total_tokens:
        raise ValueError("Instruction evaluation contains no assistant target tokens.")
    return {"loss": total_loss / total_tokens, "token_accuracy": total_correct / total_tokens,
            "target_tokens": total_tokens}
