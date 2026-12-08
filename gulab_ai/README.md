# Gulab AI Model Lab 🌹

Gulab AI is an experimental image-generation and image-editing model workspace inside Chta GJK. This is a **test-stage model project**, separate from the existing chat and image API integration.

## Honest capability statement

This repository does not contain a newly trained foundation image model or model weights. Training a competitive image model from scratch requires a very large licensed image-caption dataset, multiple high-memory GPUs, substantial compute, evaluation and safety work. Instead, this lab starts with a pretrained open-weights diffusion checkpoint and provides an inference adapter, image-to-image editing, optional LoRA fine-tuning workflow, tests and a local API. LoRA training adapts a base model; it does not create a new foundation model.

Default checkpoint: `stabilityai/stable-diffusion-xl-base-1.0`. Review its model-card licence and terms before use. The checkpoint is downloaded from Hugging Face on first run; weights are not committed to this Git repository.

## Environment

- Python 3.10+
- NVIDIA GPU strongly recommended for local generation/fine-tuning. CPU mode is intended only for limited smoke tests and may be extremely slow.
- Install PyTorch using the command appropriate for your OS/CUDA version from the official PyTorch installer.
- Then: `pip install -r requirements-gulab.txt`

## Run the local API

```bash
# optional: set a different model checkpoint
export GULAB_MODEL_ID=stabilityai/stable-diffusion-xl-base-1.0
uvicorn gulab_ai.server:app --host 127.0.0.1 --port 7861
```

OpenAPI docs are at `http://127.0.0.1:7861/docs`. The API is local-only by default. Do not expose it publicly without authentication, rate limits, upload validation, abuse controls and a proper deployment review.

- `GET /health`: model load status.
- `POST /generate`: JSON `{"prompt":"...","negative_prompt":"","steps":25,"width":1024,"height":1024}`.
- `POST /edit`: multipart fields `image` and `prompt`; image-to-image edit.

The model loads lazily on the first generation request. Generated images are written to `gulab_outputs/` (ignored by Git). The API returns the generated file path, not a public URL.

## CLI

```bash
python -m gulab_ai.generate --prompt "A rose garden after monsoon rain" --output gulab_outputs/rose.png
python -m gulab_ai.generate --prompt "Make this a watercolor illustration" --image input.png --output gulab_outputs/edit.png
```

## LoRA fine-tuning experiment

See [training/README.md](training/README.md). Use images you own or are licensed to train on, with captions and consent where relevant. Start with a small test dataset and a short run. Fine-tuning scripts and checkpoints are intentionally not run or committed automatically: they need a GPU, model download, dataset review and explicit cost/compute approval.

## Safety and privacy

Do not upload private, intimate, copyrighted or identifying images without the necessary rights and consent. Treat generated outputs and prompts as potentially sensitive. Keep this test server bound to localhost. This project does not promise perfect photorealism, HD upscaling or commercial production readiness.
