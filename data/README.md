# Dataset notes

- `seed.jsonl`: compact hand-written Hindi/English starter examples.
- `curriculum.jsonl`: generated synthetic examples for alphabets, counting, Hindi number names (0–100), tables (1–100), and arithmetic.
- `generate_curriculum.py`: reproducibly rebuilds `curriculum.jsonl` from deterministic templates.

Each JSONL line has a `text` field and a `topic` label. This corpus is a basic curriculum, not broad world knowledge or a substitute for a carefully sourced, reviewed dataset. Check examples for correctness before training.

- `language_and_dialogue.jsonl` — starter examples for English vocabulary, grammar, general knowledge and short Hindi/English conversations.

The language/dialogue set is deliberately small and illustrative. Expand it with reviewed, diverse, licensed examples; synthetic templates alone do not produce broad language understanding.

- `instructions.v1.jsonl`: small hand-reviewed instruction examples in the `instruction`/`output` format. It demonstrates dataset structure and assistant-only loss masking; it is not broad knowledge coverage.

- `instructions.evaluation.v1.jsonl`: a separate small held-out instruction set; do not add it to training inputs.
