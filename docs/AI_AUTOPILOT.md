# Chta GJK AI Autopilot

The autopilot automates the repetitive experiment loop:

1. Validate model/training configuration, training JSONL, held-out JSONL and task benchmark.
2. Save the effective configuration and dataset fingerprints.
3. Train one isolated instruction-tuning candidate.
4. Run the held-out token evaluation from the candidate pipeline.
5. Greedy-decode the task benchmark and report exact match, token F1 and category breakdown.
6. Bundle the checkpoint, run manifest, evaluation report and combined autopilot report.

## Run locally

Install the project's Python requirements and run a small smoke experiment first:

```bash
python -m scripts.autopilot --steps 10 --output-dir artifacts/autopilot/local-smoke
```

For a larger experiment, omit `--steps` to use the training config's step count, or pass an explicit value up to 5000. Larger runs may take substantial CPU/GPU time.

## GitHub automation

The `Chta GJK AI autopilot` workflow can be started from GitHub Actions using **Run workflow**. It also runs on pushes to `foundation/**` when instruction datasets, benchmark data, instruction configs, the autopilot script or candidate pipeline change. It uses CPU-only PyTorch and uploads a run artifact with 14-day retention.

The workflow file must exist on the selected branch; scheduled runs are not configured. Documentation or workflow changes also trigger a small 100-step smoke candidate run so the automation itself is exercised. The default manual run uses 100 training steps as a modest experiment, not as a quality guarantee.

## Safety and limitations

- Autopilot never registers or promotes a candidate and never changes the active model pointer.
- It does not train on user conversations.
- Failed validation stops before training; a failed training/evaluation makes the workflow fail.
- A completed run is labelled `review_required`. Inspect generated predictions, losses, dataset hashes and run manifest.
- The starter benchmark is tiny and lexical scores are not proof of semantic correctness, factual reliability, reasoning, safety or production readiness.
- Human review and stronger held-out benchmarks are required before any registry promotion.
