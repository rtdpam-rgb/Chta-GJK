# BPE Tokenizer v1

Chta GJK now has an experimental deterministic UTF-8 byte-level BPE tokenizer in
`src/bpe_tokenizer.py`. The existing `CharTokenizer` in `src/tokenizer.py`
is unchanged and remains the tokenizer for existing TinyGPT checkpoints.

## Why byte-level BPE

- The base vocabulary contains all 256 byte values, so Hindi, English, digits,
  punctuation, emoji, and unseen Unicode characters have a lossless fallback.
- Learned merges can represent frequent byte sequences with fewer tokens.
- Unicode-aware pre-tokenization keeps word, whitespace, and punctuation runs
  separate; merges do not cross those boundaries.
- The merge table is deterministic for a fixed ordered corpus and settings.

## Train a tokenizer

```bash
python scripts/train_tokenizer.py \
  --data data/seed.jsonl,data/curriculum.jsonl,data/language_and_dialogue.jsonl \
  --vocab-size 1024 \
  --min-frequency 2 \
  --out artifacts/tokenizers/bpe-v1.json
```

The output JSON contains a schema version, algorithm identifier, base
vocabulary size, ordered merge rules, and final vocabulary size. It contains no
training examples.

## Use it in Python

```python
from src.bpe_tokenizer import BPETokenizer

tokenizer = BPETokenizer.load("artifacts/tokenizers/bpe-v1.json")
ids = tokenizer.encode("नमस्ते, hello 😊")
text = tokenizer.decode(ids)
```

## Important limitation

BPE v1 is a tokenizer component only. The current TinyGPT model and its saved
checkpoints still use character IDs and cannot consume BPE token IDs. Do not
load a BPE tokenizer into a character-level checkpoint. The next integration
milestone is a tokenizer-aware model/checkpoint format with an explicit
`tokenizer_type` and compatibility tests, followed by a separate training and
evaluation comparison. BPE compression alone does not prove better language
understanding or answer quality.
