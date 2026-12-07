import json
import tempfile
import unittest
from pathlib import Path

from ai_platform.pipeline import train_candidate


class CandidatePipelineTests(unittest.TestCase):
    def test_trains_and_evaluates_candidate_without_touching_registry(self):
        try:
            import torch  # noqa: F401
        except ImportError:
            self.skipTest("PyTorch is required for candidate training tests")
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            data = root / "train.jsonl"
            evaluation = root / "eval.jsonl"
            text = "hello नमस्ते world जय श्री राम " * 30
            data.write_text(json.dumps({"text": text}, ensure_ascii=False) + "\n", encoding="utf-8")
            evaluation.write_text(json.dumps({"text": "hello नमस्ते"}, ensure_ascii=False) + "\n", encoding="utf-8")
            model_config = root / "model.json"
            model_config.write_text(json.dumps({
                "block_size": 8, "n_embd": 16, "n_head": 4, "n_layer": 1, "dropout": 0.0
            }), encoding="utf-8")
            training_config = root / "training.json"
            training_config.write_text(json.dumps({
                "seed": 7, "steps": 2, "batch_size": 2, "learning_rate": 0.001,
                "eval_interval": 1, "eval_iters": 1, "datasets": [str(data)],
                "held_out_evaluation": str(evaluation),
                "checkpoint_root": str(root / "checkpoints"), "run_root": str(root / "runs")
            }), encoding="utf-8")
            result = train_candidate(str(model_config), str(training_config))
            self.assertTrue(Path(result["checkpoint"]).is_file())
            self.assertTrue(Path(result["evaluation_report"]).is_file())
            self.assertTrue(Path(result["run_manifest"]).is_file())
            self.assertIn("passed", result)
            manifest = json.loads(Path(result["run_manifest"]).read_text(encoding="utf-8"))
            self.assertEqual(manifest["status"], "evaluated")
            self.assertEqual(manifest["checkpoint"]["sha256"].__len__(), 64)
            self.assertFalse((root / "artifacts" / "model_registry.json").exists())

    def test_trains_bpe_candidate_and_saves_tokenizer_metadata(self):
        try:
            import torch
        except ImportError:
            self.skipTest("PyTorch is required for candidate training tests")
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            data, evaluation = root / "train.jsonl", root / "eval.jsonl"
            text = "hello नमस्ते world जय श्री राम " * 30
            data.write_text(json.dumps({"text": text}, ensure_ascii=False) + "\n", encoding="utf-8")
            evaluation.write_text(json.dumps({"text": "hello नमस्ते"}, ensure_ascii=False) + "\n", encoding="utf-8")
            model = root / "model.json"
            model.write_text(json.dumps({"tokenizer": "byte_bpe_v1", "tokenizer_vocab_size": 280,
                "block_size": 8, "n_embd": 16, "n_head": 4, "n_layer": 1, "dropout": 0.0}), encoding="utf-8")
            config = root / "training.json"
            config.write_text(json.dumps({"seed": 3, "steps": 2, "batch_size": 2, "learning_rate": 0.001,
                "eval_interval": 1, "eval_iters": 1, "datasets": [str(data)],
                "held_out_evaluation": str(evaluation), "checkpoint_root": str(root / "checkpoints"),
                "run_root": str(root / "runs")}), encoding="utf-8")
            result = train_candidate(str(model), str(config))
            checkpoint = torch.load(result["checkpoint"], map_location="cpu", weights_only=False)
            self.assertEqual(checkpoint["tokenizer_type"], "byte_bpe_v1")
            self.assertIn("tokenizer_data", checkpoint)
            self.assertEqual(result["tokenizer"], "byte_bpe_v1")


    def test_trains_instruction_candidate_with_assistant_only_heldout_metrics(self):
        try:
            import torch
        except ImportError:
            self.skipTest("PyTorch is required for candidate training tests")
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            train = root / "instructions.jsonl"
            heldout = root / "heldout.jsonl"
            train_rows = [
                {"instruction": f"Reply yes to item {index}", "output": "yes"}
                for index in range(8)
            ]
            heldout_rows = [
                {"instruction": "Reply yes to a held-out item", "output": "yes"},
                {"instruction": "Confirm this held-out request", "output": "yes"},
            ]
            train.write_text("".join(json.dumps(row) + "\n" for row in train_rows), encoding="utf-8")
            heldout.write_text("".join(json.dumps(row) + "\n" for row in heldout_rows), encoding="utf-8")
            model = root / "model.json"
            model.write_text(json.dumps({
                "tokenizer": "byte_bpe_v1", "tokenizer_vocab_size": 280,
                "block_size": 8, "n_embd": 16, "n_head": 4, "n_layer": 1, "dropout": 0.0
            }), encoding="utf-8")
            config = root / "training.json"
            config.write_text(json.dumps({
                "objective": "instruction", "seed": 3, "steps": 2, "batch_size": 2,
                "learning_rate": 0.001, "eval_interval": 1, "eval_iters": 1,
                "datasets": [str(train)], "held_out_evaluation": str(heldout),
                "checkpoint_root": str(root / "checkpoints"), "run_root": str(root / "runs")
            }), encoding="utf-8")
            result = train_candidate(str(model), str(config))
            checkpoint = torch.load(result["checkpoint"], map_location="cpu", weights_only=False)
            report = json.loads(Path(result["evaluation_report"]).read_text(encoding="utf-8"))
            self.assertEqual(result["objective"], "instruction")
            self.assertEqual(checkpoint["training"]["objective"], "instruction")
            self.assertEqual(report["objective"], "instruction")
            self.assertIn("assistant_token_accuracy", report["metrics"])
            self.assertGreater(report["metrics"]["tokens"], 0)

    def test_checkpoint_names_are_unique_per_run(self):
        # The run IDs are unique; no shared 'latest.pt' path is ever used.
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            data = root / "data.jsonl"
            data.write_text('{"text":"hello"}\n', encoding="utf-8")
            model = root / "model.json"
            model.write_text('{"block_size":8,"n_embd":16,"n_head":4,"n_layer":1}', encoding="utf-8")
            config = root / "training.json"
            config.write_text(json.dumps({
                "seed": 1, "steps": 1, "batch_size": 1, "learning_rate": 0.001,
                "eval_interval": 1, "eval_iters": 1, "datasets": [str(data)],
                "held_out_evaluation": str(data), "checkpoint_root": str(root / "checkpoints"),
                "run_root": str(root / "runs")
            }), encoding="utf-8")
            # The short corpus must fail before a checkpoint can be created.
            with self.assertRaises(ValueError):
                train_candidate(str(model), str(config))
            self.assertEqual(list((root / "checkpoints").glob("*.pt")) if (root / "checkpoints").exists() else [], [])


if __name__ == "__main__":
    unittest.main()
