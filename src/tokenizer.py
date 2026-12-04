"""Unicode-safe character tokenizer used by the experimental baseline.

This baseline tokenizes by Unicode code point, not by words or subwords.
"""


class CharTokenizer:
    """Maps each distinct Unicode character to a stable integer ID."""

    def __init__(self, vocab):
        self.vocab = list(vocab)
        if len(self.vocab) != len(set(self.vocab)):
            raise ValueError("Vocabulary contains duplicate characters.")
        self.stoi = {char: index for index, char in enumerate(self.vocab)}
        self.itos = {index: char for index, char in enumerate(self.vocab)}

    @classmethod
    def from_text(cls, text):
        if not text:
            raise ValueError("Cannot build a tokenizer from empty text.")
        return cls(sorted(set(text)))

    def encode(self, text):
        unknown = sorted(set(char for char in text if char not in self.stoi))
        if unknown:
            preview = ", ".join(repr(char) for char in unknown[:8])
            raise ValueError(f"Text contains characters outside vocabulary: {preview}")
        return [self.stoi[char] for char in text]

    def decode(self, token_ids):
        try:
            return "".join(self.itos[int(token_id)] for token_id in token_ids)
        except KeyError as exc:
            raise ValueError(f"Unknown token ID: {exc.args[0]}") from exc

    @property
    def vocab_size(self):
        return len(self.vocab)
