# Task-level benchmark

Run after candidate training:

```bash
python -m scripts.evaluate_benchmark --checkpoint artifacts/checkpoints/<run-id>.pt --benchmark data/benchmark.smoke.v1.jsonl
```

The JSONL schema is one object per line with non-empty `prompt`, `reference`, and `category` strings. Prompts should include the assistant-generation prefix. Evaluation uses deterministic greedy decoding (`top_k=1`) and reports normalized exact match, whitespace-token F1, and category averages.

The starter smoke set is deliberately tiny and is not a representative quality benchmark. Its references are curated examples, not a broad factual knowledge test. Metrics can be gamed by short answers and do not assess semantic equivalence, factuality, reasoning, calibration, safety, or usefulness. Inspect predictions manually and grow a separate, contamination-controlled held-out benchmark before using these metrics for release decisions. Do not compare scores across materially different benchmark versions without recording the version and dataset hash.

This benchmark is diagnostic only: it does not automatically approve or promote a candidate.
