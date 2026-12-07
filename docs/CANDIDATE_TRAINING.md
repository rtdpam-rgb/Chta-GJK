# Candidate training pipeline

The platform now has an explicit local candidate-training command. It connects
the existing TinyGPT trainer architecture to the run-manifest and model-registry
lifecycle without changing the old `src/train.py` CLI.

## Run a candidate

```bash
python scripts/train_candidate.py \
  --model-config configs/model.base.json \
  --training-config configs/training.base.json
```

The command validates both configs and every training JSONL file, creates a
fingerprinted run manifest, trains the existing character-level TinyGPT
architecture, writes a uniquely named checkpoint, and evaluates it against
`held_out_evaluation`. Run and checkpoint artifacts are local and ignored by
Git. Existing checkpoint paths are never overwritten.

The evaluation report's pass gates are deliberately narrow: the held-out set
must contain examples/tokens and the character-level loss must be finite.
Passing is **not** evidence of factual correctness, reasoning, instruction
following, safety, or production readiness. No automatic promotion occurs.

After manually reviewing the report, register and promote explicitly:

```bash
python scripts/model_registry.py register \
  --version candidate-001 \
  --checkpoint artifacts/checkpoints/<run-id>.pt \
  --evaluation-report runs/<run-id>/evaluation.json \
  --run-manifest runs/<run-id>/run.json
python scripts/model_registry.py promote --version candidate-001
```

Rollback remains a separate explicit registry operation. The training command
does not change the active model pointer or train on chat conversations.
