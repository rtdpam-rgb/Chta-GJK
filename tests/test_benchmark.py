import unittest

from src.benchmark import normalize_answer, token_f1


class BenchmarkMetricTests(unittest.TestCase):
    def test_normalization_ignores_case_spacing_and_common_punctuation(self):
        self.assertEqual(normalize_answer("  HELLO,   World! "), "hello world")
        self.assertEqual(normalize_answer("नमस्ते।"), "नमस्ते")

    def test_exact_match_equivalent_has_full_f1(self):
        self.assertEqual(token_f1("The answer is 42.", "the answer is 42"), 1.0)

    def test_partial_overlap_has_expected_f1(self):
        self.assertAlmostEqual(token_f1("red blue", "red green"), 0.5)

    def test_empty_answers(self):
        self.assertEqual(token_f1("", ""), 1.0)
        self.assertEqual(token_f1("", "answer"), 0.0)


if __name__ == "__main__":
    unittest.main()
