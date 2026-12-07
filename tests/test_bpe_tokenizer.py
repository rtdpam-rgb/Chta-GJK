import tempfile
import unittest
from pathlib import Path

from src.bpe_tokenizer import BPETokenizer


class BPETokenizerTests(unittest.TestCase):
    def test_byte_fallback_round_trips_hindi_english_symbols_and_emoji(self):
        tokenizer = BPETokenizer()
        text = "नमस्ते दुनिया! Hello १२३ 😊\n"
        self.assertEqual(tokenizer.decode(tokenizer.encode(text)), text)

    def test_training_learns_merges_and_round_trips(self):
        corpus = [
            "hello hello hello नमस्ते नमस्ते",
            "hello world hello world",
            "नमस्ते दुनिया नमस्ते दुनिया",
        ]
        tokenizer = BPETokenizer.train(corpus, vocab_size=300, min_frequency=2)
        self.assertGreater(tokenizer.vocab_size, 256)
        text = "hello नमस्ते दुनिया! नई भाषा"
        self.assertEqual(tokenizer.decode(tokenizer.encode(text)), text)

    def test_tokenizer_save_and_load_preserves_encoding(self):
        tokenizer = BPETokenizer.train(["banana banana bandana"], vocab_size=280)
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "tokenizer.json"
            tokenizer.save(path)
            loaded = BPETokenizer.load(path)
            text = "banana 🍌"
            self.assertEqual(loaded.encode(text), tokenizer.encode(text))
            self.assertEqual(loaded.decode(loaded.encode(text)), text)

    def test_empty_corpus_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "empty"):
            BPETokenizer.train(["", "  "], vocab_size=260)

    def test_vocab_size_below_byte_base_is_rejected(self):
        with self.assertRaisesRegex(ValueError, ">= 256"):
            BPETokenizer.train(["hello"], vocab_size=255)

    def test_corrupt_merge_reference_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "not been defined"):
            BPETokenizer([[256, 1]])


if __name__ == "__main__":
    unittest.main()
