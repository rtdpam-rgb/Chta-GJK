"""Train and save a byte-level BPE tokenizer from JSONL text datasets."""
import argparse
import json
from pathlib import Path

from src.bpe_tokenizer import BPETokenizer


def load_texts(paths: str) -> list[str]:
    texts = []
    for dataset in paths.split(","):
        dataset = dataset.strip()
        if not dataset:
            continue
        with open(dataset, encoding="utf-8") as handle:
            for line_number, line in enumerate(handle, 1):
                if not line.strip():
                    continue
                try:
                    record = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise ValueError(f"Invalid JSON in {dataset}:{line_number}: {exc}") from exc
                if not isinstance(record, dict) or not isinstance(record.get("text"), str):
                    raise ValueError(f"{dataset}:{line_number}: expected an object with string 'text'")
                if record["text"].strip():
                    texts.append(record["text"])
    if not texts:
        raise ValueError("No non-empty text examples found in the supplied datasets.")
    return texts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--data",
        default="data/seed.jsonl,data/curriculum.jsonl,data/language_and_dialogue.jsonl",
        help="Comma-separated JSONL files with a string 'text' field.",
    )
    parser.add_argument("--vocab-size", type=int, default=1024)
    parser.add_argument("--min-frequency", type=int, default=2)
    parser.add_argument("--out", default="artifacts/tokenizers/bpe-v1.json")
    args = parser.parse_args()

    texts = load_texts(args.data)
    tokenizer = BPETokenizer.train(
        texts, vocab_size=args.vocab_size, min_frequency=args.min_frequency
    )
    output = Path(args.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    tokenizer.save(output)
    original_bytes = sum(len(text.encode("utf-8")) for text in texts)
    encoded_tokens = sum(len(tokenizer.encode(text)) for text in texts)
    print(f"Saved BPE tokenizer: {output}")
    print(f"Vocabulary size: {tokenizer.vocab_size}")
    print(f"Training examples: {len(texts)}")
    print(f"UTF-8 bytes: {original_bytes}; BPE tokens: {encoded_tokens}")
    print("This tokenizer is not yet wired into TinyGPT checkpoints or inference.")


if __name__ == "__main__":
    main()
