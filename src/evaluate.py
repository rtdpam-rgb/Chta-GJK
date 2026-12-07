"""Evaluate a saved character or byte-BPE checkpoint on held-out JSONL text."""
import argparse
import json
import math

import torch

from src.model import TinyGPT
from src.tokenizer_factory import tokenizer_from_checkpoint


def load_evaluation_text(path):
    examples = []
    with open(path, encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                item = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON in {path}:{line_number}: {exc}") from exc
            text = item.get("text", "") if isinstance(item, dict) else ""
            if isinstance(text, str) and text.strip():
                examples.append(text.strip())
    if not examples:
        raise ValueError("Evaluation dataset has no non-empty 'text' examples.")
    return "\n".join(examples), len(examples)


def evaluate(checkpoint_path, data_path):
    device = "cuda" if torch.cuda.is_available() else "cpu"
    checkpoint = torch.load(checkpoint_path, map_location=device, weights_only=False)
    tokenizer = tokenizer_from_checkpoint(checkpoint)
    model_config = dict(checkpoint["config"])
    model_config.pop("vocab_size", None)
    model = TinyGPT(tokenizer.vocab_size, **model_config).to(device)
    model.load_state_dict(checkpoint["model"])
    model.eval()

    text, example_count = load_evaluation_text(data_path)
    token_ids = tokenizer.encode(text)
    ids = torch.tensor(token_ids, dtype=torch.long, device=device)
    if ids.numel() < 2:
        raise ValueError("Evaluation text must contain at least two tokens.")

    total_loss = 0.0
    total_targets = 0
    with torch.no_grad():
        for start in range(0, ids.numel() - 1, model.block_size):
            end = min(start + model.block_size, ids.numel() - 1)
            x, y = ids[start:end], ids[start + 1:end + 1]
            _, loss = model(x.unsqueeze(0), y.unsqueeze(0))
            count = y.numel()
            total_loss += loss.item() * count
            total_targets += count

    average_loss = total_loss / total_targets
    try:
        perplexity = math.exp(average_loss)
    except OverflowError:
        perplexity = float("inf")
    return {"examples": example_count, "tokens": total_targets, "loss": average_loss,
            "perplexity": perplexity, "device": device, "tokenizer": checkpoint.get("tokenizer_type", "unicode_character_v1")}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", default="checkpoints/model.pt")
    parser.add_argument("--data", default="data/evaluation.jsonl")
    args = parser.parse_args()
    metrics = evaluate(args.checkpoint, args.data)
    print(f"Evaluation examples: {metrics['examples']}")
    print(f"Target tokens: {metrics['tokens']}")
    print(f"Token-level loss: {metrics['loss']:.4f}")
    print(f"Perplexity: {metrics['perplexity']:.4f}")
    print(f"Tokenizer: {metrics['tokenizer']}")
    print(f"Device: {metrics['device']}")
    print("These metrics measure next-token prediction, not factual correctness.")


if __name__ == "__main__":
    main()
