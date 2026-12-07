import json
import tempfile
import unittest
from pathlib import Path

from ai_platform.config import ConfigError, validate_model_config, validate_training_config
from ai_platform.datasets import DatasetError, inspect_jsonl
from ai_platform.experiments import create_run


class ConfigTests(unittest.TestCase):
    def test_valid_model_config(self):
        validate_model_config({"block_size": 32, "n_embd": 64, "n_head": 4, "n_layer": 2})

    def test_rejects_incompatible_attention_dimensions(self):
        with self.assertRaises(ConfigError):
            validate_model_config({"block_size": 32, "n_embd": 63, "n_head": 4, "n_layer": 2})

    def test_rejects_unknown_training_objective(self):
        with self.assertRaises(ConfigError):
            validate_training_config({
                "seed": 1, "steps": 1, "batch_size": 1, "eval_interval": 1,
                "eval_iters": 1, "learning_rate": 0.001, "datasets": ["data.jsonl"],
                "objective": "magic"
            })

    def test_validates_training_settings(self):
        validate_training_config({
            "seed": 1, "steps": 10, "batch_size": 2, "eval_interval": 5,
            "eval_iters": 2, "learning_rate": 0.001, "datasets": ["data.jsonl"]
        })


class DatasetTests(unittest.TestCase):
    def test_inspects_jsonl_and_hashes_source(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "sample.jsonl"
            path.write_text(
                json.dumps({"text": "नमस्ते"}) + "\n" +
                json.dumps({"text": "नमस्ते"}) + "\n",
                encoding="utf-8",
            )
            result = inspect_jsonl(path)
            self.assertEqual(result["records"], 2)
            self.assertEqual(result["duplicate_text_records"], 1)
            self.assertEqual(len(result["sha256"]), 64)

    def test_inspects_instruction_and_message_jsonl(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "instruction.jsonl"
            path.write_text(
                json.dumps({"instruction": "Explain", "output": "A clear answer"}) + "\\n" +
                json.dumps({"messages": [{"role": "user", "content": "Hi"},
                                        {"role": "assistant", "content": "Hello"}]}) + "\\n",
                encoding="utf-8",
            )
            result = inspect_jsonl(path)
            self.assertEqual(result["records"], 2)
            self.assertEqual(result["format"], "mixed")
            self.assertGreater(result["characters"], 0)

    def test_rejects_missing_text(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "bad.jsonl"
            path.write_text('{"question":"hello"}\n', encoding="utf-8")
            with self.assertRaises(DatasetError):
                inspect_jsonl(path)


class ExperimentTests(unittest.TestCase):
    def test_creates_prepared_manifest_without_training(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            config = root / "training.json"
            dataset = root / "data.jsonl"
            config.write_text('{"steps": 1}\n', encoding="utf-8")
            dataset.write_text('{"text":"hello"}\n', encoding="utf-8")
            manifest_path = create_run(config, [str(dataset)], root / "runs", "test-revision")
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            self.assertEqual(manifest["status"], "prepared")
            self.assertEqual(manifest["revision"], "test-revision")
            self.assertEqual(manifest["datasets"][0]["records"], 1)
            self.assertIsNone(manifest["metrics"])


if __name__ == "__main__":
    unittest.main()
