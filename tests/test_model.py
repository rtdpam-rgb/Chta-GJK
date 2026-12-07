import unittest

import torch

from src.model import TinyGPT


class TinyGPTTests(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(7)
        self.model = TinyGPT(
            vocab_size=12, block_size=8, n_embd=16, n_head=4, n_layer=1, dropout=0
        )

    def test_forward_returns_expected_logits_and_loss(self):
        tokens = torch.randint(0, 12, (2, 6))
        logits, loss = self.model(tokens, tokens)
        self.assertEqual(tuple(logits.shape), (2, 6, 12))
        self.assertTrue(torch.isfinite(loss).item())

    def test_rejects_sequence_longer_than_context(self):
        tokens = torch.zeros((1, 9), dtype=torch.long)
        with self.assertRaisesRegex(ValueError, "exceeds block_size"):
            self.model(tokens)

    def test_generation_length(self):
        prompt = torch.tensor([[1, 2, 3]])
        result = self.model.generate(prompt, max_new_tokens=4, top_k=5)
        self.assertEqual(tuple(result.shape), (1, 7))

    def test_greedy_generation_is_repeatable(self):
        prompt = torch.tensor([[1, 2, 3]])
        first = self.model.generate(prompt, max_new_tokens=5, greedy=True)
        second = self.model.generate(prompt, max_new_tokens=5, greedy=True)
        self.assertTrue(torch.equal(first, second))

    def test_generation_rejects_invalid_temperature(self):
        with self.assertRaisesRegex(ValueError, "temperature"):
            self.model.generate(torch.tensor([[1]]), temperature=0)


if __name__ == "__main__":
    unittest.main()
