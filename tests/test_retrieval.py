import json
import os
import tempfile
import unittest

from src.retrieval import TfidfRetriever, character_ngrams, load_qa, tokenize


class RetrievalTests(unittest.TestCase):
    def test_tokenizer_supports_hindi_and_english(self):
        self.assertEqual(tokenize("Hello दुनिया १२३"), ["hello", "दुनिया", "१२३"])

    def test_loads_question_answer_pairs(self):
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", suffix=".jsonl", delete=False
        ) as handle:
            handle.write(json.dumps({
                "text": "User: पानी का सूत्र क्या है?\nAssistant: H2O है।"
            }, ensure_ascii=False) + "\n")
            path = handle.name
        try:
            self.assertEqual(
                load_qa(path),
                [("पानी का सूत्र क्या है?", "H2O है।")],
            )
        finally:
            os.unlink(path)

    def test_retrieves_matching_answer(self):
        retriever = TfidfRetriever([
            ("पानी का रासायनिक सूत्र क्या है?", "पानी का सूत्र H2O है।"),
            ("भारत की राजधानी क्या है?", "भारत की राजधानी नई दिल्ली है।"),
        ])
        results = retriever.search("पानी का सूत्र")
        self.assertTrue(results)
        self.assertEqual(results[0]["answer"], "पानी का सूत्र H2O है।")

    def test_no_overlap_returns_no_result(self):
        retriever = TfidfRetriever([("भारत की राजधानी?", "नई दिल्ली।")])
        self.assertEqual(retriever.search("quantum mechanics"), [])

    def test_character_ngrams_help_with_word_form_variants(self):
        retriever = TfidfRetriever([("किताब का अर्थ बताओ", "Book")])
        results = retriever.search("किताबें")
        self.assertTrue(results)
        self.assertEqual(results[0]["answer"], "Book")
        self.assertTrue(character_ngrams("hello"))

    def test_word_weight_must_be_in_range(self):
        with self.assertRaisesRegex(ValueError, "between 0 and 1"):
            TfidfRetriever([], word_weight=1.5)

    def test_limit_must_be_positive(self):
        retriever = TfidfRetriever([("hello", "hi")])
        with self.assertRaisesRegex(ValueError, "positive"):
            retriever.search("hello", limit=0)


if __name__ == "__main__":
    unittest.main()
