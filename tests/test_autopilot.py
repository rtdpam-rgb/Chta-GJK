import json
import tempfile
import unittest
from pathlib import Path

from scripts.autopilot import _sha256, _write_json


class AutopilotUtilityTests(unittest.TestCase):
    def test_atomic_json_writer_round_trips_unicode(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "report.json"
            _write_json(path, {"status": "review_required", "message": "नमस्ते"})
            self.assertEqual(json.loads(path.read_text(encoding="utf-8"))["message"], "नमस्ते")
            self.assertFalse(path.with_suffix(".json.tmp").exists())

    def test_sha256_is_stable(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "data.txt"
            path.write_text("Chta GJK", encoding="utf-8")
            self.assertEqual(_sha256(path), _sha256(path))


if __name__ == "__main__":
    unittest.main()
