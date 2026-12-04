"""Train the tiny character-level language model on JSONL text records."""
import argparse
import json
import os
import random
import torch
from src.model import TinyGPT


def load_text(path):
    rows = []
    for dataset_path in path.split(","):
      with open(dataset_path.strip(), encoding="utf-8") as f:
        for line in f:
            if line.strip():
                item = json.loads(line)
                text = item.get("text", "").strip()
                if text:
                    rows.append(text)
    if not rows:
        raise ValueError("Dataset is empty. Add JSONL records with a 'text' field.")
    return "\n".join(rows)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--data", default="data/seed.jsonl,data/curriculum.jsonl,data/language_and_dialogue.jsonl")
    p.add_argument("--steps", type=int, default=1000)
    p.add_argument("--batch-size", type=int, default=32)
    p.add_argument("--block-size", type=int, default=128)
    p.add_argument("--lr", type=float, default=3e-4)
    p.add_argument("--out", default="checkpoints/model.pt")
    args = p.parse_args()
    torch.manual_seed(1337)
    random.seed(1337)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    text = load_text(args.data)
    vocab = sorted(set(text))
    stoi = {ch: i for i, ch in enumerate(vocab)}
    itos = {i: ch for ch, i in stoi.items()}
    data = torch.tensor([stoi[ch] for ch in text], dtype=torch.long)
    if len(data) <= args.block_size + 1:
        raise ValueError("Dataset text is too short for block_size; add more examples or reduce it.")

    def batch():
        starts = torch.randint(0, len(data) - args.block_size - 1, (args.batch_size,))
        x = torch.stack([data[s:s + args.block_size] for s in starts]).to(device)
        y = torch.stack([data[s + 1:s + args.block_size + 1] for s in starts]).to(device)
        return x, y

    model = TinyGPT(len(vocab), block_size=args.block_size).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr)
    model.train()
    for step in range(1, args.steps + 1):
        x, y = batch()
        _, loss = model(x, y)
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        if step == 1 or step % 100 == 0:
            print(f"step {step}/{args.steps} | loss {loss.item():.4f} | device {device}")

    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    torch.save({
        "model": model.state_dict(), "vocab": vocab,
        "config": {"block_size": args.block_size, "n_embd": 128, "n_head": 4, "n_layer": 4},
    }, args.out)
    print(f"Saved checkpoint: {args.out}")
    print("Note: this is a tiny character-level baseline, not a production-quality assistant.")


if __name__ == "__main__":
    main()
