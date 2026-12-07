"""Run task-level greedy-generation evaluation on a checkpoint."""
import argparse
import json

import torch

from src.benchmark import evaluate_generation, load_benchmark
from src.model import TinyGPT
from src.tokenizer_factory import tokenizer_from_checkpoint


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--benchmark", required=True)
    parser.add_argument("--output", default=None)
    parser.add_argument("--max-new-tokens", type=int, default=96)
    args = parser.parse_args()
    device = "cuda" if torch.cuda.is_available() else "cpu"
    checkpoint = torch.load(args.checkpoint, map_location=device, weights_only=False)
    tokenizer = tokenizer_from_checkpoint(checkpoint)
    config = dict(checkpoint["config"])
    config.pop("vocab_size", None)
    model = TinyGPT(tokenizer.vocab_size, **config).to(device)
    model.load_state_dict(checkpoint["model"])
    model.eval()
    report = evaluate_generation(model, tokenizer, load_benchmark(args.benchmark),
                                 device=device, max_new_tokens=args.max_new_tokens)
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    if args.output:
        with open(args.output, "w", encoding="utf-8") as handle:
            handle.write(rendered + "\\n")
    print(rendered)


if __name__ == "__main__":
    main()
