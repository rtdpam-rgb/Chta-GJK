# Chta GJK — Model Training Runtime v1

**Implementation status:** added to the candidate-training pipeline; CI validation is required before merge.

This runtime improves optimization mechanics for the existing TinyGPT candidate trainer. It does not change model weights, model architecture, datasets, or the active registry pointer by itself.

## Included

- Gradient accumulation: combine multiple micro-batches into one optimizer update when GPU memory is limited.
- Learning-rate warmup: ramp the learning rate during the first configured optimizer steps.
- Cosine or constant learning-rate schedule.
- Optional CUDA mixed precision: `fp16` or `bf16`; CPU automatically runs in `fp32`.
- Gradient clipping with a configurable maximum norm.
- Training settings are recorded in the candidate checkpoint metadata.

## Configuration

The following optional keys live in `configs/training.*.json`:

| Key | Default | Meaning |
| --- | --- | --- |
| `gradient_accumulation_steps` | 1 | Micro-batches per optimizer update |
| `warmup_steps` | 0 | Number of initial optimizer updates used for LR warmup |
| `lr_schedule` | `cosine` | `cosine` or `constant` |
| `min_lr_ratio` | 0.1 | Final cosine LR as a fraction of the configured learning rate |
| `precision` | `fp32` | `fp32`, `fp16`, or `bf16` |
| `max_grad_norm` | 1.0 | Gradient clipping threshold |

Example GPU experiment settings (only use after checking GPU support and memory):

```json
{
  "gradient_accumulation_steps": 4,
  "warmup_steps": 100,
  "lr_schedule": "cosine",
  "min_lr_ratio": 0.1,
  "precision": "bf16",
  "max_grad_norm": 1.0
}
```

Keep `precision` as `fp32` for CPU-only runs. If a low-precision mode is requested on CPU, the runtime safely uses full precision.

## Run

```bash
python -m unittest discover -s tests -v
python -m scripts.autopilot --steps 10 --output-dir artifacts/autopilot/training-runtime-smoke
```

The autopilot creates an isolated candidate and never promotes it automatically. A successful smoke run validates execution, not model quality. Larger and more capable models still require substantially more licensed, high-quality data, suitable GPU compute, broader held-out benchmarks, and human review.
