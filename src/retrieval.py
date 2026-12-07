"""Hybrid lexical retriever for Hindi/English teaching examples.

Combines word TF-IDF with character n-gram TF-IDF. This helps with small
spelling and inflection differences, but it is not semantic understanding.
"""
import json
import math
import re
import unicodedata
from collections import Counter


def tokenize(text):
    """Split text into Unicode letter/number runs, retaining combining marks.

    Python's regular-expression \\w class omits many Unicode combining marks.
    That breaks Indic words because vowel signs and virama characters are
    commonly encoded as marks. Grouping by Unicode category keeps those marks
    attached to their base letters for Hindi and other scripts.
    """
    tokens = []
    current = []
    for character in text:
        category = unicodedata.category(character)
        if category[0] in {"L", "N"} or category == "Pc":
            current.append(character)
        elif category[0] == "M" and current:
            current.append(character)
        else:
            if current:
                tokens.append("".join(current).casefold())
                current = []
    if current:
        tokens.append("".join(current).casefold())
    return tokens


def character_ngrams(text, min_n=2, max_n=3):
    grams = []
    for token in tokenize(text):
        padded = f"^{token}$"
        for size in range(min_n, max_n + 1):
            grams.extend(padded[index:index + size]
                         for index in range(max(0, len(padded) - size + 1)))
    return grams


def load_qa(paths):
    pairs = []
    for path in paths.split(","):
        path = path.strip()
        if not path:
            continue
        with open(path, encoding="utf-8") as handle:
            for line_number, line in enumerate(handle, start=1):
                if not line.strip():
                    continue
                try:
                    record = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise ValueError(f"Invalid JSON in {path}:{line_number}: {exc}") from exc
                if not isinstance(record, dict):
                    continue
                text = record.get("text", "")
                if not isinstance(text, str):
                    continue
                user_match = re.search(
                    r"(?:^|\\n)User:\\s*(.*?)(?=\\nAssistant:)",
                    text,
                    flags=re.DOTALL,
                )
                assistant_match = re.search(
                    r"(?:^|\\n)Assistant:\\s*(.*)",
                    text,
                    flags=re.DOTALL,
                )
                if user_match and assistant_match:
                    question = user_match.group(1).strip()
                    answer = assistant_match.group(1).strip()
                    if question and answer:
                        pairs.append((question, answer))
    return pairs


class TfidfRetriever:
    def __init__(self, pairs, word_weight=0.65):
        if not 0.0 <= word_weight <= 1.0:
            raise ValueError("word_weight must be between 0 and 1")
        self.pairs = list(pairs)
        self.word_weight = word_weight
        self.word_vectors, self.word_idf = self._build_vectors(
            [Counter(tokenize(question)) for question, _ in self.pairs]
        )
        self.char_vectors, self.char_idf = self._build_vectors(
            [Counter(character_ngrams(question)) for question, _ in self.pairs]
        )

    def _build_vectors(self, documents):
        document_frequency = Counter()
        for document in documents:
            document_frequency.update(document.keys())
        idf = {
            feature: math.log(1 + len(documents) / (1 + count)) + 1
            for feature, count in document_frequency.items()
        }
        vectors = []
        for document in documents:
            weighted = {
                feature: count * idf[feature]
                for feature, count in document.items()
            }
            norm = math.sqrt(sum(value * value for value in weighted.values()))
            vectors.append(
                {feature: value / norm for feature, value in weighted.items()}
                if norm else {}
            )
        return vectors, idf

    @staticmethod
    def _cosine(query_vector, document_vector):
        return sum(
            weight * document_vector.get(feature, 0.0)
            for feature, weight in query_vector.items()
        )

    def _query_vector(self, text, features, idf):
        counts = Counter(features(text))
        if not counts:
            return {}
        # Unknown query features receive a finite IDF and simply score zero
        # unless the same feature occurs in a stored question.
        unknown_idf = math.log(1 + len(self.pairs)) + 1
        weighted = {
            feature: count * idf.get(feature, unknown_idf)
            for feature, count in counts.items()
        }
        norm = math.sqrt(sum(value * value for value in weighted.values()))
        return {feature: value / norm for feature, value in weighted.items()} if norm else {}

    def search(self, query, limit=3):
        if limit < 1:
            raise ValueError("limit must be positive")
        if not self.pairs:
            return []
        word_query = self._query_vector(query, tokenize, self.word_idf)
        char_query = self._query_vector(query, character_ngrams, self.char_idf)
        if not word_query and not char_query:
            return []
        scored = []
        for index, (question, answer) in enumerate(self.pairs):
            word_score = self._cosine(word_query, self.word_vectors[index])
            char_score = self._cosine(char_query, self.char_vectors[index])
            score = self.word_weight * word_score + (1 - self.word_weight) * char_score
            if score > 0:
                scored.append({"question": question, "answer": answer, "score": score})
        scored.sort(key=lambda item: item["score"], reverse=True)
        return scored[:limit]
