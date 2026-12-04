import unittest

from src.tokenizer import CharTokenizer


class CharTokenizerTests(unittest.TestCase):
    def test_round_trip_hindi_english_and_symbols(self):
        text = "नमस्ते, hello! १२३ 😊"
        tokenizer = CharTokenizer.from_text(text)
        self.assertEqual(tokenizer.decode(tokenizer.encode(text)), text)

    def test_unknown_character_is_reported(self):
        tokenizer = CharTokenizer.from_text("abc")
        with self.assertRaisesRegex(ValueError, "outside vocabulary"):
            tokenizer.encode("abd")

    def test_duplicate_vocabulary_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "duplicate"):
            CharTokenizer(["a", "a"])

    def test_empty_training_text_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "empty"):
            CharTokenizer.from_text("")


if __name__ == "__main__":
    unittest.main()
