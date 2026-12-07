"""Versioned tokenizer construction and backward-compatible checkpoint loading."""
from __future__ import annotations

from src.bpe_tokenizer import BPETokenizer
from src.tokenizer import CharTokenizer


def train_tokenizer(text: str, tokenizer_type: str = "char", vocab_size: int = 1024):
    if tokenizer_type == "char":
        return CharTokenizer.from_text(text)
    if tokenizer_type == "bpe":
        return BPETokenizer.train([text], vocab_size=vocab_size)
    raise ValueError(f"Unsupported tokenizer type: {tokenizer_type}")


def tokenizer_checkpoint_fields(tokenizer):
    if isinstance(tokenizer, BPETokenizer):
        return {"tokenizer_type": "byte_bpe_v1", "tokenizer_data": tokenizer.to_dict()}
    if isinstance(tokenizer, CharTokenizer):
        return {"tokenizer_type": "unicode_character_v1"}
    raise TypeError(f"Unsupported tokenizer class: {type(tokenizer).__name__}")


def tokenizer_from_checkpoint(checkpoint):
    """Load new versioned tokenizers and legacy checkpoints without metadata."""
    tokenizer_type = checkpoint.get("tokenizer_type", "unicode_character_v1")
    if tokenizer_type == "byte_bpe_v1":
        payload = checkpoint.get("tokenizer_data")
        if not isinstance(payload, dict):
            raise ValueError("BPE checkpoint is missing tokenizer_data.")
        tokenizer = BPETokenizer.from_dict(payload)
    elif tokenizer_type == "unicode_character_v1":
        if "vocab" not in checkpoint:
            raise ValueError("Character checkpoint is missing its vocabulary.")
        tokenizer = CharTokenizer(checkpoint["vocab"])
    else:
        raise ValueError(f"Unsupported checkpoint tokenizer type: {tokenizer_type}")
    expected_vocab = checkpoint.get("config", {}).get("vocab_size")
    if expected_vocab is not None and expected_vocab != tokenizer.vocab_size:
        raise ValueError("Checkpoint model vocab_size does not match tokenizer vocabulary.")
    return tokenizer


def decode_generated(tokenizer, token_ids):
    """Decode generated tokens, replacing an incomplete final byte sequence."""
    if isinstance(tokenizer, BPETokenizer):
        return tokenizer.decode(token_ids, errors="replace")
    return tokenizer.decode(token_ids)
