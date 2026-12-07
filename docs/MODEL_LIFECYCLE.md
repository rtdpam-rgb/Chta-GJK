# Model lifecycle: candidates, promotion and rollback

This is the next platform layer after the experiment manifest. It is metadata-only: it never trains a model, edits checkpoint bytes, or changes the frontend.

## Registry file

The local registry is stored at `artifacts/model_registry.json` (ignored by Git). Each registered version records:
- immutable version label and lifecycle status (`candidate`, `active`, `retained`);
- checkpoint path and SHA-256;
- evaluation report path and SHA-256;
- originating run ID and metrics;
- registration and promotion timestamps.

## Candidate lifecycle

1. Prepare a run with `python scripts/prepare_run.py`.
2. Train a new checkpoint to a unique path; never overwrite the currently active checkpoint.
3. Evaluate the candidate on held-out data and task-level tests. Write a JSON report with `passed: true` only when all required gates pass, plus a non-empty numeric `metrics` object.
4. Register it:

```bash
python scripts/model_registry.py register \
  --version v0.1.0 \
  --checkpoint artifacts/checkpoints/v0.1.0/model.pt \
  --evaluation artifacts/evaluations/v0.1.0.json \
  --run-manifest runs/<run-id>/run.json
```

5. Promote only after reviewing evaluation:

```bash
python scripts/model_registry.py promote --version v0.1.0
python scripts/model_registry.py list
```

6. If a newly promoted model regresses, switch the active pointer back:

```bash
python scripts/model_registry.py rollback
```

## Safety properties and current limitations

- A candidate cannot be registered unless its report explicitly says `passed: true`.
- Checkpoint and report hashes are re-checked at promotion to detect changed or missing files.
- Duplicate version labels are rejected.
- Registry writes use an atomic file replacement.
- Rollback changes only the active-version pointer; it does not delete or rewrite weights.
- This is a local single-writer registry for development, not a concurrent distributed registry or secure production deployment.
- Metric values are recorded for review; generic metrics are not automatically comparable across different evaluation suites. A human-approved report remains necessary.
- Never mark a report as passed just to bypass a gate. Keep evaluation data separate from training data.
