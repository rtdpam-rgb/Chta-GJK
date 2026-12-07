import json
import os
import tempfile
import unittest

from src.evaluate import load_evaluation_text


class EvaluationDataTests(unittest.TestCase):
    def test_loads_non_empty_examples(self):
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", suffix=".jsonl", delete=False
        ) as handle:
            handle.write(json.dumps({"text": "नमस्ते"}, ensure_ascii=False) + "\n")
            handle.write(json.dumps({"text": "hello"}) + "\n")
            path = handle.name
        try:
            self.assertEqual(load_evaluation_text(path), ("नमस्ते\nhello", 2))
        finally:
            os.unlink(path)

    def test_rejects_empty_evaluation_file(self):
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", suffix=".jsonl", delete=False
        ) as handle:
            handle.write("{}\n")
            path = handle.name
        try:
            with self.assertRaisesRegex(ValueError, "no non-empty"):
                load_evaluation_text(path)
        finally:
            os.unlink(path)


if __name__ == "__main__":
    unittest.main()
