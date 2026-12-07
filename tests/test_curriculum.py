import unittest


class CurriculumSanityTests(unittest.TestCase):
    def test_basic_arithmetic_examples(self):
        self.assertEqual(7 + 8, 15)
        self.assertEqual(19 - 6, 13)
        self.assertEqual(9 * 7, 63)
        self.assertEqual(84 // 7, 12)

    def test_table_generation(self):
        for base in range(1, 101):
            self.assertEqual([base * n for n in range(1, 11)][-1], base * 10)


if __name__ == "__main__":
    unittest.main()
