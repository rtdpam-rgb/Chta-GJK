import json
import os
import tempfile
import unittest

from src.train import load_text


class DatasetLoaderTests(unittest.TestCase):
    def test_loads_multiple_jsonl_files_in_order(self):
        with tempfile.TemporaryDirectory() as directory:
            first = os.path.join(directory, "first.jsonl")
            second = os.path.join(directory, "second.jsonl")
            with open(first, "w", encoding="utf-8") as handle:
                handle.write(json.dumps({"text": "नमस्ते"}) + "\n")
            with open(second, "w", encoding="utf-8") as handle:
                handle.write(json.dumps({"text": "hello"}) + "\n")
            self.assertEqual(load_text(f"{first},{second}"), "नमस्ते\nhello")

    def test_ignores_blank_lines_and_empty_text(self):
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", suffix=".jsonl", delete=False
        ) as handle:
            handle.write("\n")
            handle.write(json.dumps({"text": "   "}) + "\n")
            handle.write(json.dumps({"text": "learn"}) + "\n")
            path = handle.name
        try:
            self.assertEqual(load_text(path), "learn")
        finally:
            os.unlink(path)

    def test_reports_invalid_json_with_line_number(self):
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", suffix=".jsonl", delete=False
        ) as handle:
            handle.write("{}\n{not-json}\n")
            path = handle.name
        try:
            with self.assertRaisesRegex(ValueError, r":2:"):
                load_text(path)
        finally:
            os.unlink(path)

    def test_rejects_empty_dataset(self):
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", suffix=".jsonl", delete=False
        ) as handle:
            handle.write("{}\n")
            path = handle.name
        try:
            with self.assertRaisesRegex(ValueError, "Dataset is empty"):
                load_text(path)
        finally:
            os.unlink(path)


if __name__ == "__main__":
    unittest.main()
