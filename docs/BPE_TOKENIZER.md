# BPE Tokenizer v1 and model integration

Chta GJK includes a deterministic UTF-8 byte-level BPE tokenizer in src/bpe_tokenizer.py. The original Unicode character tokenizer remains supported for existing checkpoints and as the default training mode.

## Train the model with BPE

```bash
python -m src.train --tokenizer bpe --vocab-size 1024 --steps 1000
python -m src.evaluate --checkpoint checkpoints/model.pt --data data/evaluation.jsonl
python -m src.chat --checkpoint checkpoints/model.pt
```

For the original baseline, omit --tokenizer bpe; character-level training remains the default. BPE vocabulary size must be at least 256. Checkpoints store tokenizer_type and the complete BPE merge table, so evaluation and chat can reconstruct the exact tokenizer without an external tokenizer file.

## Standalone tokenizer training

```bash
python -m scripts.train_tokenizer --data data/seed.jsonl,data/curriculum.jsonl,data/language_and_dialogue.jsonl --vocab-size 1024 --min-frequency 2 --out artifacts/tokenizers/bpe-v1.json
```

## Backward compatibility and limitations

Legacy checkpoints without tokenizer metadata are interpreted as unicode_character_v1. The loader checks tokenizer vocabulary size against the model configuration when present. Chat decodes only newly generated tokens, and byte-BPE generation replaces an incomplete final UTF-8 sequence rather than crashing.

BPE is connected to compact TinyGPT training, evaluation, and chat. It changes tokenization and context efficiency, not model intelligence. Next-token loss and perplexity are tokenizer-dependent and cannot be directly compared across tokenizers as a standalone quality score. Task-level answer-quality, factuality, and safety evaluation are still required.