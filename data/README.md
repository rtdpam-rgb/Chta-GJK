# Dataset notes

- `seed.jsonl`: compact hand-written Hindi/English starter examples.
- `curriculum.jsonl`: generated synthetic examples for alphabets, counting, Hindi number names (0–100), tables (1–100), and arithmetic.
- `generate_curriculum.py`: reproducibly rebuilds `curriculum.jsonl` from deterministic templates.

Each JSONL line has a `text` field and a `topic` label. This corpus is a basic curriculum, not broad world knowledge or a substitute for a carefully sourced, reviewed dataset. Check examples for correctness before training.
