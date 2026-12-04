"""Small transparent TF-IDF retriever over the project's JSONL teaching examples.

This is lexical retrieval, not a semantic embedding model.
"""
import json
import math
import re
from collections import Counter


TOKEN_PATTERN = re.compile(r"[\w]+", flags=re.UNICODE)


def tokenize(text):
    return [token.casefold() for token in TOKEN_PATTERN.findall(text)]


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
                text = record.get("text", "")
                if not isinstance(text, str):
                    continue
                user_match = re.search(
                    r"(?:^|\n)User:\s*(.*?)(?=\nAssistant:)",
                    text,
                    flags=re.DOTALL,
                )
                assistant_match = re.search(
                    r"(?:^|\n)Assistant:\s*(.*)",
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
    def __init__(self, pairs):
        self.pairs = list(pairs)
        self.documents = [Counter(tokenize(question)) for question, _ in self.pairs]
        self.document_frequency = Counter()
        for document in self.documents:
            self.document_frequency.update(document.keys())
        self.idf = {
            token: math.log(1 + len(self.documents) / (1 + count)) + 1
            for token, count in self.document_frequency.items()
        }
        self.vectors = [self._vector(document) for document in self.documents]

    def _vector(self, counts):
        vector = {
            token: count * self.idf.get(token, math.log(1 + len(self.pairs)) + 1)
            for token, count in counts.items()
        }
        norm = math.sqrt(sum(value * value for value in vector.values()))
        if norm:
            return {token: value / norm for token, value in vector.items()}
        return {}

    def search(self, query, limit=3):
        if limit < 1:
            raise ValueError("limit must be positive")
        query_counts = Counter(tokenize(query))
        if not query_counts or not self.pairs:
            return []
        query_vector = self._vector(query_counts)
        if not query_vector:
            return []
        scored = []
        for index, document_vector in enumerate(self.vectors):
            score = sum(
                weight * document_vector.get(token, 0.0)
                for token, weight in query_vector.items()
            )
            if score > 0:
                question, answer = self.pairs[index]
                scored.append({
                    "question": question,
                    "answer": answer,
                    "score": score,
                })
        scored.sort(key=lambda item: item["score"], reverse=True)
        return scored[:limit]
