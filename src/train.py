"""Train the compact language-model baseline with character or byte-BPE tokens."""
import argparse
import json
import os
import random

import torch

from src.model import TinyGPT
from src.tokenizer_factory import train_tokenizer, tokenizer_checkpoint_fields


def load_text(paths):
    rows = []
    for dataset_path in paths.split(","):
        dataset_path = dataset_path.strip()
        if not dataset_path:
            continue
        with open(dataset_path, encoding="utf-8") as handle:
            for line_number, line in enumerate(handle, start=1):
                if not line.strip():
                    continue
                try:
                    item = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise ValueError(
                        f"Invalid JSON in {dataset_path}:{line_number}: {exc}"
                    ) from exc
                text = item.get("text", "") if isinstance(item, dict) else ""
                if isinstance(text, str) and text.strip():
                    rows.append(text.strip())
    if not rows:
        raise ValueError("Dataset is empty. Add JSONL records with a 'text' field.")
    return "\n".join(rows)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default="data/seed.jsonl,data/curriculum.jsonl,data/language_and_dialogue.jsonl")
    parser.add_argument("--steps", type=int, default=1000)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--block-size", type=int, default=128)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--eval-interval", type=int, default=100)
    parser.add_argument("--eval-iters", type=int, default=20)
    parser.add_argument("--tokenizer", choices=("char", "bpe"), default="char")
    parser.add_argument("--vocab-size", type=int, default=1024, help="Target BPE vocabulary size; ignored for char tokenizer")
    parser.add_argument("--out", default="checkpoints/model.pt")
    args = parser.parse_args()

    if args.steps < 1 or args.batch_size < 1 or args.block_size < 1:
        parser.error("--steps, --batch-size and --block-size must be positive")
    if args.eval_interval < 1 or args.eval_iters < 1:
        parser.error("--eval-interval and --eval-iters must be positive")
    if args.tokenizer == "bpe" and args.vocab_size < 256:
        parser.error("--vocab-size must be at least 256 for byte-BPE")

    torch.manual_seed(1337)
    random.seed(1337)
    device = "cuda" if torch.cuda.is_available() else "cpu"

    text = load_text(args.data)
    if args.tokenizer == "bpe":
        # Learn merges from the training portion only; byte fallback covers
        # unseen validation bytes without leaking validation statistics.
        split_at = int(len(text) * 0.9)
        train_text, val_text = text[:split_at], text[split_at:]
        tokenizer = train_tokenizer(train_text, args.tokenizer, args.vocab_size)
        train_data = torch.tensor(tokenizer.encode(train_text), dtype=torch.long)
        val_data = torch.tensor(tokenizer.encode(val_text), dtype=torch.long)
    else:
        tokenizer = train_tokenizer(text, args.tokenizer, args.vocab_size)
        encoded = torch.tensor(tokenizer.encode(text), dtype=torch.long)
        split_at = int(len(encoded) * 0.9)
        train_data, val_data = encoded[:split_at], encoded[split_at:]

    if len(train_data) <= args.block_size or len(val_data) <= args.block_size:
        raise ValueError("Training or validation data is too short for the selected block size.")

    def batch(source):
        if len(source) <= args.block_size:
            raise ValueError("A data split is too short for the selected block size.")
        starts = torch.randint(0, len(source) - args.block_size, (args.batch_size,))
        x = torch.stack([source[start:start + args.block_size] for start in starts])
        y = torch.stack([source[start + 1:start + args.block_size + 1] for start in starts])
        return x.to(device), y.to(device)

    @torch.no_grad()
    def estimate_loss(model):
        model.eval()
        scores = {}
        for name, source in (("train", train_data), ("val", val_data)):
            losses = torch.zeros(args.eval_iters)
            for iteration in range(args.eval_iters):
                x, y = batch(source)
                _, loss = model(x, y)
                losses[iteration] = loss.item()
            scores[name] = losses.mean().item()
        model.train()
        return scores

    model = TinyGPT(tokenizer.vocab_size, block_size=args.block_size).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr)
    for step in range(1, args.steps + 1):
        x, y = batch(train_data)
        _, loss = model(x, y)
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        if step == 1 or step % args.eval_interval == 0 or step == args.steps:
            scores = estimate_loss(model)
            print(f"step {step}/{args.steps} | train {scores['train']:.4f} | val {scores['val']:.4f} | device {device}")

    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    checkpoint = {
        "model": model.state_dict(),
        "config": {"block_size": args.block_size, "n_embd": 128, "n_head": 4, "n_layer": 4, "vocab_size": tokenizer.vocab_size},
        "training": {"steps": args.steps, "data": args.data, "train_loss": scores["train"], "val_loss": scores["val"], "tokenizer": args.tokenizer},
        **tokenizer_checkpoint_fields(tokenizer),
    }
    if args.tokenizer == "char":
        checkpoint["vocab"] = tokenizer.vocab
    torch.save(checkpoint, args.out)
    print(f"Saved checkpoint: {args.out}")
    print(f"Tokenizer: {args.tokenizer} | vocabulary: {tokenizer.vocab_size}")
    print("This is a compact experimental baseline, not a production assistant.")


if __name__ == "__main__":
    main()
