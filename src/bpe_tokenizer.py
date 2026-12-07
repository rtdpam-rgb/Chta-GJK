"""Deterministic UTF-8 byte-level BPE tokenizer for the Chta GJK model track.

The first 256 IDs represent individual bytes, so every Unicode string can be
encoded without an unknown-token path. Learned merges never cross the
pre-tokenization boundaries (word, whitespace, or punctuation/symbol runs).
"""
from __future__ import annotations

import json
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Iterable


SCHEMA_VERSION = 1
BYTE_VOCAB_SIZE = 256


def _segment_class(character: str) -> str:
    category = unicodedata.category(character)
    if category[0] in {"L", "N", "M"}:
        return "word"
    if character.isspace():
        return "space"
    return "other"


def _pretokenize(text: str) -> list[str]:
    """Split into lossless Unicode-aware runs while retaining all characters."""
    if not text:
        return []
    segments = []
    start = 0
    previous = _segment_class(text[0])
    for index in range(1, len(text)):
        current = _segment_class(text[index])
        if current != previous:
            segments.append(text[start:index])
            start = index
            previous = current
    segments.append(text[start:])
    return segments


class BPETokenizer:
    """A compact byte-level BPE tokenizer with a JSON-serializable vocabulary."""

    def __init__(self, merges: Iterable[Iterable[int]] = ()):
        self.merges: list[tuple[int, int]] = []
        self.token_bytes: list[bytes] = [bytes([value]) for value in range(BYTE_VOCAB_SIZE)]
        for pair in merges:
            if len(pair) != 2:
                raise ValueError("Each BPE merge must contain exactly two token IDs.")
            left, right = (int(pair[0]), int(pair[1]))
            if left < 0 or right < 0 or left >= len(self.token_bytes) or right >= len(self.token_bytes):
                raise ValueError("BPE merge references a token that has not been defined.")
            self.merges.append((left, right))
            self.token_bytes.append(self.token_bytes[left] + self.token_bytes[right])
        self._merge_rank = {pair: rank for rank, pair in enumerate(self.merges)}
        if len(self._merge_rank) != len(self.merges):
            raise ValueError("BPE merge rules must be unique.")

    @property
    def vocab_size(self) -> int:
        return len(self.token_bytes)

    @classmethod
    def train(cls, texts: Iterable[str], vocab_size: int = 512, min_frequency: int = 2):
        if isinstance(vocab_size, bool) or not isinstance(vocab_size, int) or vocab_size < BYTE_VOCAB_SIZE:
            raise ValueError(f"vocab_size must be an integer >= {BYTE_VOCAB_SIZE}")
        if isinstance(min_frequency, bool) or not isinstance(min_frequency, int) or min_frequency < 1:
            raise ValueError("min_frequency must be a positive integer")

        segment_counts: Counter[tuple[int, ...]] = Counter()
        for text in texts:
            if not isinstance(text, str):
                raise ValueError("BPE training texts must all be strings.")
            if not text.strip():
                continue
            for segment in _pretokenize(text):
                encoded = tuple(segment.encode("utf-8"))
                if encoded:
                    segment_counts[encoded] += 1
        if not segment_counts:
            raise ValueError("Cannot train BPE tokenizer from empty text.")

        sequences = {sequence: count for sequence, count in segment_counts.items()}
        merges: list[tuple[int, int]] = []
        next_id = BYTE_VOCAB_SIZE

        while next_id < vocab_size:
            pair_counts: Counter[tuple[int, int]] = Counter()
            for sequence, frequency in sequences.items():
                for pair in zip(sequence, sequence[1:]):
                    pair_counts[pair] += frequency
            if not pair_counts:
                break
            best_pair, frequency = min(
                pair_counts.items(), key=lambda item: (-item[1], item[0])
            )
            if frequency < min_frequency:
                break

            updated: Counter[tuple[int, ...]] = Counter()
            for sequence, count in sequences.items():
                merged = []
                index = 0
                while index < len(sequence):
                    if index + 1 < len(sequence) and sequence[index:index + 2] == best_pair:
                        merged.append(next_id)
                        index += 2
                    else:
                        merged.append(sequence[index])
                        index += 1
                updated[tuple(merged)] += count
            sequences = dict(updated)
            merges.append(best_pair)
            next_id += 1

        return cls(merges)

    def encode(self, text: str) -> list[int]:
        if not isinstance(text, str):
            raise TypeError("text must be a string")
        output: list[int] = []
        for segment in _pretokenize(text):
            symbols = list(segment.encode("utf-8"))
            for pair in self.merges:
                merged = []
                index = 0
                while index < len(symbols):
                    if index + 1 < len(symbols) and (symbols[index], symbols[index + 1]) == pair:
                        merged.append(BYTE_VOCAB_SIZE + self._merge_rank[pair])
                        index += 2
                    else:
                        merged.append(symbols[index])
                        index += 1
                symbols = merged
            output.extend(symbols)
        return output

    def decode(self, token_ids: Iterable[int], errors: str = "strict") -> str:
        output = bytearray()
        for token_id in token_ids:
            if isinstance(token_id, bool) or not isinstance(token_id, int):
                raise ValueError(f"Token ID must be an integer: {token_id!r}")
            if token_id < 0 or token_id >= self.vocab_size:
                raise ValueError(f"Unknown token ID: {token_id}")
            output.extend(self.token_bytes[token_id])
        try:
            return output.decode("utf-8", errors=errors)
        except UnicodeDecodeError as exc:
            raise ValueError("Token sequence does not decode to valid UTF-8.") from exc

    def to_dict(self) -> dict:
        return {
            "schema_version": SCHEMA_VERSION,
            "algorithm": "utf8-byte-bpe",
            "base_vocab_size": BYTE_VOCAB_SIZE,
            "merges": [list(pair) for pair in self.merges],
            "vocab_size": self.vocab_size,
        }

    @classmethod
    def from_dict(cls, payload: dict):
        if payload.get("schema_version") != SCHEMA_VERSION:
            raise ValueError("Unsupported BPE tokenizer schema version.")
        if payload.get("algorithm") != "utf8-byte-bpe" or payload.get("base_vocab_size") != BYTE_VOCAB_SIZE:
            raise ValueError("Unsupported BPE tokenizer format.")
        tokenizer = cls(payload.get("merges", []))
        if payload.get("vocab_size") != tokenizer.vocab_size:
            raise ValueError("BPE tokenizer vocabulary size does not match its merge table.")
        return tokenizer

    def save(self, path: str | Path) -> None:
        Path(path).write_text(
            json.dumps(self.to_dict(), ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    @classmethod
    def load(cls, path: str | Path):
        try:
            payload = json.loads(Path(path).read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            raise ValueError(f"Invalid tokenizer JSON: {exc}") from exc
        if not isinstance(payload, dict):
            raise ValueError("Tokenizer file root must be a JSON object.")
        return cls.from_dict(payload)
