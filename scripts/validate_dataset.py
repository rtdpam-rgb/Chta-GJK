"""Validate JSONL training data and print a reproducible dataset summary."""
import argparse
import json

from ai_platform.datasets import inspect_jsonl


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paths", nargs="+", help="JSONL dataset files")
    args = parser.parse_args()
    summaries = [inspect_jsonl(path) for path in args.paths]
    print(json.dumps(summaries, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
