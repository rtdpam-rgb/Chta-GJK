# Chta GJK — AI Platform Foundation

**Status:** Foundation scaffold v0.1.0  
**Scope:** Reproducible development and safe iteration around the existing experimental language-model track.

## Why this layer exists

Chta GJK has an experimental TinyGPT in `src/`, JSONL learning data in `data/`, character and byte-level BPE tokenizers, and training/evaluation/chat scripts. This platform layer does not replace those files. It adds the control plane needed to configure, inspect, validate, compare, and safely evolve future model versions.

## Architecture

```text
Chta GJK product interface (existing web UI)
                 |
        Secure backend (future)
                 |
       Model serving interface (future)
                 |
       Model registry / release gate (future)
                 |
   +-------------+------------------+
   |             |                  |
Training     Evaluation         Dataset governance
pipeline     & quality gates    & version hashes
   |             |                  |
   +-------------+------------------+
                 |
       Versioned experiment runs
                 |
     Existing experimental src/model.py
```

## Repository responsibilities

- `src/`: model, versioned character/BPE tokenizers, training, evaluation and local chat implementation.
- `ai_platform/pipeline.py`: isolated candidate training and held-out next-token evaluation for either supported tokenizer.
- `ai_platform/registry.py`: local candidate registration, explicit promotion and rollback with checkpoint/report hash checks.
- `data/`: JSONL datasets. Keep held-out evaluation examples separate from training data.
- `configs/`: explicit, reviewable model and training settings.
- `ai_platform/config.py`: configuration loading and validation.
- `ai_platform/datasets.py`: JSONL schema checks, duplicate counts and SHA-256 fingerprints.
- `ai_platform/experiments.py`: immutable-per-run preparation manifest with config/data fingerprints.
- `scripts/validate_dataset.py`: inspect data before training.
- `scripts/prepare_run.py`: validate configs and create a run record; does not train.
- `runs/`: generated run manifests (local artifacts; do not commit private data).
- `artifacts/checkpoints/`: future versioned model checkpoints (not committed).
- `.github/workflows/ai-platform-ci.yml`: automatic foundation tests on pushes and pull requests.

## First-run commands

```bash
python -m unittest discover -s tests -p "test_ai_platform.py" -v
python scripts/validate_dataset.py data/seed.jsonl data/curriculum.jsonl data/language_and_dialogue.jsonl
python -m scripts.prepare_run
```

The run-preparation command creates a timestamped manifest under `runs/`. It records the training-config hash and each dataset's hash, record count, character count and duplicate count. It intentionally does not start training or overwrite a checkpoint.

## Safe model update lifecycle

1. Add or revise a dataset in a dedicated change; record its source, license, language, topic and review status.
2. Validate JSONL structure and inspect duplicate counts and dataset fingerprints.
3. Create a new experiment manifest with explicit config and code revision.
4. Train into a new checkpoint path. Never overwrite the current best checkpoint.
5. Evaluate on a held-out dataset and a task-level Hindi/English quality suite.
6. Compare the candidate with the currently approved model; check regressions, safety and factuality.
7. Promote only an approved candidate to a named model version. Keep the previous version available for rollback.
8. Update the serving pointer only after validation; keep the frontend independent of model internals.

## Important limitations

- TinyGPT remains a tiny educational decoder-only model, not a production-scale LLM.
- BPE is supported in model training and candidate runs; its main benefit is token compression/context efficiency, not improved reasoning by itself.
- Token-level loss/perplexity depends on the tokenizer and should not be compared directly across tokenizer types.
- Character-level loss/perplexity alone cannot establish answer correctness or reasoning ability.
- This scaffold does not yet implement distributed training, automatic learning from user chats, cloud serving, or production-grade task evaluation. The local registry is not a hosted serving registry.
- Do not train on private conversations or user files without explicit permission, data minimization, and a reviewable retention policy.
- Do not put API keys, credentials, private datasets, or model weights in the public repository.

## Versioning rule

Every candidate model should have a unique version and an associated run manifest, dataset fingerprints, config, code revision, evaluation report and approval status. A model update is a new candidate—not an in-place mutation of the last known-good model.


## Model registry lifecycle

The local model registry is implemented in `ai_platform/registry.py`. It records candidates with checkpoint and evaluation SHA-256 hashes, requires an explicit passing evaluation report, promotes reviewed candidates, and supports rollback to the previous version. Use `scripts/model_registry.py` for register/promote/list/rollback operations. Full instructions and limitations are in `docs/MODEL_LIFECYCLE.md`.


## Training runtime v1

Candidate training now supports gradient accumulation, warmup with cosine/constant learning-rate schedules, configurable gradient clipping, and optional CUDA fp16/bf16 autocast. CPU runs stay in fp32. The settings are validated and recorded in checkpoint metadata. See `docs/MODEL_TRAINING_RUNTIME.md`. These changes improve training execution and memory flexibility; they do not add knowledge to the model or guarantee better answer quality without larger reviewed datasets and stronger evaluation.
