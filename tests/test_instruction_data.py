import json
import tempfile
import unittest
from pathlib import Path

import torch

from src.bpe_tokenizer import BPETokenizer
from src.instruction_data import (
    load_instruction_examples, split_instruction_examples,
    build_instruction_windows, instruction_batch,
)
from src.model import TinyGPT


class InstructionDataTests(unittest.TestCase):
    def write_jsonl(self, root, rows):
        path = root / "instructions.jsonl"
        path.write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows),
                        encoding="utf-8")
        return path

    def test_loads_instruction_schema_and_masks_prompt_tokens(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            path = self.write_jsonl(root, [
                {"instruction": "2 + 3 कितना है?", "output": "5", "system": "संक्षेप में उत्तर दो।"},
                {"instruction": "नमस्ते कहो", "output": "नमस्ते!"},
                {"instruction": "Translate hello", "input": "Hindi", "output": "नमस्ते"},
            ])
            examples = load_instruction_examples(str(path))
            self.assertEqual(len(examples), 3)
            train, validation = split_instruction_examples(examples, seed=5)
            self.assertEqual(len(train) + len(validation), 3)
            corpus = "\n".join(x["prompt"] + x["completion"] for x in train)
            tokenizer = BPETokenizer.train([corpus], vocab_size=300)
            windows = build_instruction_windows(train, tokenizer, block_size=64)
            self.assertTrue(all(x.shape == (64,) and y.shape == (64,) for x, y in windows))
            self.assertTrue(all((y != -100).any().item() for _, y in windows))
            self.assertTrue(any((y == -100).any().item() for _, y in windows))

    def test_supports_multi_turn_messages(self):
        with tempfile.TemporaryDirectory() as directory:
            path = self.write_jsonl(Path(directory), [{
                "messages": [
                    {"role": "user", "content": "नमस्ते"},
                    {"role": "assistant", "content": "नमस्ते!"},
                    {"role": "user", "content": "2 + 2?"},
                    {"role": "assistant", "content": "4"},
                ]
            }])
            examples = load_instruction_examples(str(path))
            self.assertEqual(len(examples), 2)
            self.assertIn("नमस्ते!", examples[1]["prompt"])
            self.assertEqual(examples[1]["completion"], "4\n")

    def test_rejects_missing_output_and_bad_message_roles(self):
        with tempfile.TemporaryDirectory() as directory:
            path = self.write_jsonl(Path(directory), [{"instruction": "answer me"}])
            with self.assertRaisesRegex(ValueError, "output"):
                load_instruction_examples(str(path))
            path = self.write_jsonl(Path(directory), [{
                "messages": [{"role": "user", "content": "hello"}, {"role": "tool", "content": "not allowed"}]
            }])
            with self.assertRaisesRegex(ValueError, "role"):
                load_instruction_examples(str(path))

    def test_split_is_deterministic_and_disjoint(self):
        examples = [{"prompt": str(i), "completion": "x"} for i in range(20)]
        train_a, val_a = split_instruction_examples(examples, seed=17)
        train_b, val_b = split_instruction_examples(examples, seed=17)
        self.assertEqual(train_a, train_b)
        self.assertEqual(val_a, val_b)
        self.assertFalse(set(map(id, train_a)) & set(map(id, val_a)))


    def test_long_completion_is_covered_across_multiple_windows(self):
        prompt = "<|user|>\nSay a long test string.\n<|assistant|>\n"
        completion = ("answer " * 30) + "\n"
        tokenizer = BPETokenizer.train([prompt + completion], vocab_size=300, min_frequency=1)
        windows = build_instruction_windows(
            [{"prompt": prompt, "completion": completion}], tokenizer, block_size=8
        )
        predicted_targets = sum(int((y != -100).sum().item()) for _, y in windows)
        expected_targets = len(tokenizer.encode(prompt + completion)) - len(tokenizer.encode(prompt))
        self.assertGreater(len(windows), 1)
        self.assertEqual(predicted_targets, expected_targets)

    def test_masked_prompt_targets_are_ignored_by_model_loss(self):
        model = TinyGPT(vocab_size=300, block_size=8, n_embd=16, n_head=4, n_layer=1, dropout=0)
        x = torch.randint(0, 300, (2, 8))
        y = torch.full((2, 8), -100, dtype=torch.long)
        y[:, 5:] = torch.randint(0, 300, (2, 3))
        _, loss = model(x, y)
        self.assertTrue(torch.isfinite(loss).item())
        batch_x, batch_y = instruction_batch([(x[0], y[0]), (x[1], y[1])], 2, "cpu")
        self.assertEqual(tuple(batch_x.shape), (2, 8))
        self.assertEqual(tuple(batch_y.shape), (2, 8))


if __name__ == "__main__":
    unittest.main()
