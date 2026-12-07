"""Validate configs/data and create a run manifest without launching training."""
import argparse
import json

from ai_platform.config import load_json, validate_model_config, validate_training_config
from ai_platform.experiments import create_run


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-config", default="configs/model.base.json")
    parser.add_argument("--training-config", default="configs/training.base.json")
    parser.add_argument("--output-dir", default="runs")
    parser.add_argument("--revision", default=None, help="Optional Git commit SHA or release label")
    args = parser.parse_args()

    model_config = load_json(args.model_config)
    training_config = load_json(args.training_config)
    validate_model_config(model_config)
    validate_training_config(training_config)
    manifest = create_run(
        args.training_config,
        training_config["datasets"],
        args.output_dir,
        args.revision,
    )
    print(f"Prepared run manifest: {manifest}")
    print("Model and training configs passed validation. No training was started.")


if __name__ == "__main__":
    main()
