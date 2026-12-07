# Candidate training pipeline

The explicit candidate-training command creates a fingerprinted run, trains an isolated TinyGPT checkpoint, evaluates it on held-out data, and writes a report. It supports two objectives:

- `causal`: next-token language-model training over JSONL records with a `text` field.
- `instruction`: assistant-only supervised fine-tuning over `instruction`/`output` or role-based `messages` records. User and system prompt tokens are masked from the loss.

## Causal baseline

```bash
python -m scripts.train_candidate \
  --model-config configs/model.base.json \
  --training-config configs/training.base.json
```

## Instruction-tuning candidate

A small starter configuration and a separate held-out set are included:

```bash
python -m scripts.train_candidate \
  --model-config configs/model.instruction.json \
  --training-config configs/training.instruction.json
```

The instruction config uses byte-level BPE, so held-out Unicode bytes remain encodable even when unseen during tokenizer training. The pipeline splits complete examples into training and internal validation sets before learning BPE merges. It evaluates the final candidate only on `data/instructions.evaluation.v1.jsonl`, which is not included in training.

Both modes create a unique checkpoint under `artifacts/checkpoints/`, a run manifest and an evaluation report. Existing checkpoints are never overwritten, and training never changes the active model pointer.

## Evaluation and promotion

The pass gate checks only that held-out evaluation has non-empty target tokens and finite loss. Instruction reports additionally include assistant-token accuracy. These small-set metrics do not establish broad factual accuracy, reasoning, instruction following, safety, or production readiness. Token-level loss/perplexity depend on tokenizer and objective and should not be compared as if they were the same task.

After reviewing the report and dataset quality, register and promote explicitly:

```bash
python -m scripts.model_registry register \
  --version candidate-001 \
  --checkpoint artifacts/checkpoints/<run-id>.pt \
  --evaluation runs/<run-id>/evaluation.json \
  --run-manifest runs/<run-id>/run.json
python -m scripts.model_registry promote --version candidate-001
```

Rollback remains a separate explicit registry operation. No user conversations are used as training data, and no candidate is automatically promoted.
