import unittest

from src.bpe_tokenizer import BPETokenizer
from src.tokenizer import CharTokenizer
from src.tokenizer_factory import decode_generated, tokenizer_checkpoint_fields, tokenizer_from_checkpoint


class TokenizerCheckpointTests(unittest.TestCase):
    def test_bpe_checkpoint_round_trip(self):
        tokenizer = BPETokenizer.train(["नमस्ते hello 😊 " * 8], vocab_size=280)
        checkpoint = {"config": {"vocab_size": tokenizer.vocab_size}, **tokenizer_checkpoint_fields(tokenizer)}
        restored = tokenizer_from_checkpoint(checkpoint)
        sample = "नमस्ते / hello 😊"
        self.assertEqual(restored.decode(restored.encode(sample)), sample)

    def test_legacy_checkpoint_without_tokenizer_metadata(self):
        tokenizer = CharTokenizer.from_text("abc")
        restored = tokenizer_from_checkpoint({"vocab": tokenizer.vocab, "config": {}})
        self.assertEqual(restored.decode(restored.encode("cab")), "cab")

    def test_bpe_generated_output_replaces_incomplete_utf8(self):
        tokenizer = BPETokenizer()
        self.assertEqual(decode_generated(tokenizer, [0xE0, 0xA4]), "�")

    def test_rejects_vocab_mismatch(self):
        tokenizer = BPETokenizer()
        checkpoint = {"config": {"vocab_size": 257}, **tokenizer_checkpoint_fields(tokenizer)}
        with self.assertRaisesRegex(ValueError, "does not match"):
            tokenizer_from_checkpoint(checkpoint)


if __name__ == "__main__":
    unittest.main()
