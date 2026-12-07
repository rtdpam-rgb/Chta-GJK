import json
import tempfile
import unittest
from pathlib import Path

from ai_platform.registry import (
    RegistryError,
    list_models,
    promote_candidate,
    register_candidate,
    rollback,
)


class RegistryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.registry = self.root / "registry.json"
        self.checkpoint = self.root / "model.pt"
        self.checkpoint.write_bytes(b"test-checkpoint-bytes")
        self.report = self.root / "evaluation.json"
        self.report.write_text(
            json.dumps({"passed": True, "metrics": {"held_out_loss": 1.25, "task_accuracy": 0.8}}),
            encoding="utf-8",
        )
        self.run = self.root / "run.json"
        self.run.write_text(json.dumps({"run_id": "unit-test-run"}), encoding="utf-8")

    def tearDown(self):
        self.temp.cleanup()

    def register(self, version):
        return register_candidate(version, self.checkpoint, self.report, self.run, self.registry)

    def test_register_promote_and_rollback(self):
        self.register("v1")
        self.assertEqual(promote_candidate("v1", self.registry)["active_version"], "v1")
        self.register("v2")
        self.assertEqual(promote_candidate("v2", self.registry)["previous_version"], "v1")
        state = rollback(self.registry)
        self.assertEqual(state["active_version"], "v1")
        self.assertEqual(list_models(self.registry)["models"]["v2"]["status"], "retained")

    def test_rejects_failed_evaluation(self):
        self.report.write_text(json.dumps({"passed": False, "metrics": {"loss": 2.0}}), encoding="utf-8")
        with self.assertRaises(RegistryError):
            self.register("bad-v1")

    def test_rejects_duplicate_version(self):
        self.register("v1")
        with self.assertRaises(RegistryError):
            self.register("v1")

    def test_detects_checkpoint_tampering_before_promotion(self):
        self.register("v1")
        self.checkpoint.write_bytes(b"modified")
        with self.assertRaises(RegistryError):
            promote_candidate("v1", self.registry)

    def test_requires_explicit_evaluation_pass(self):
        self.report.write_text(json.dumps({"metrics": {"loss": 1.0}}), encoding="utf-8")
        with self.assertRaises(RegistryError):
            self.register("v1")

    def test_rollback_requires_previous_version(self):
        with self.assertRaises(RegistryError):
            rollback(self.registry)


if __name__ == "__main__":
    unittest.main()
