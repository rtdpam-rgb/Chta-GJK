"""Explicitly train and evaluate a local model candidate."""
import argparse
import json

from ai_platform.pipeline import train_candidate


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-config", default="configs/model.base.json")
    parser.add_argument("--training-config", default="configs/training.base.json")
    parser.add_argument("--output-root", default=None, help="Override the configured run root")
    parser.add_argument("--revision", default=None, help="Optional Git commit SHA or release label")
    args = parser.parse_args()
    result = train_candidate(args.model_config, args.training_config, args.output_root, args.revision)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    print("Candidate is not active. Register and promote it separately after review.")


if __name__ == "__main__":
    main()
