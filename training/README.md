# Gulab AI LoRA training experiment

## What training means here

Gulab AI currently wraps a pretrained diffusion checkpoint. The recommended first learning experiment is **LoRA fine-tuning**, which learns a small adapter for a narrow style/concept. It does not train a new text-to-image foundation model from scratch. Do not describe the model as trained until a training run completes and the resulting adapter is evaluated.

## Dataset preparation

1. Use only images you own or are explicitly licensed to use for model training.
2. Remove private/identifying material and get consent where people are depicted.
3. Prepare 20–100 consistent, high-quality images for a first small experiment.
4. Add a meaningful caption for each image. Avoid personal data in captions.
5. Keep the dataset outside Git unless its licence explicitly allows redistribution. Do not commit private images.

Expected local layout (not committed):
```
training/dataset/
  image-001.jpg
  image-001.txt
  image-002.jpg
  image-002.txt
```

## Compute and software

LoRA fine-tuning SDXL still needs a capable CUDA GPU and significant VRAM/storage. Follow the current official Hugging Face Diffusers SDXL LoRA training guide and install versions compatible with its example script. Check the base checkpoint licence and all dataset licences first.

Official guide: https://huggingface.co/docs/diffusers/training/lora

Typical workflow (illustrative; exact flags can change with the upstream Diffusers release):
```bash
# Clone the official Diffusers repository separately and install its training extras.
git clone https://github.com/huggingface/diffusers
cd diffusers
pip install -e .
pip install -r examples/text_to_image/requirements_sdxl.txt
accelerate config
accelerate launch examples/text_to_image/train_text_to_image_lora_sdxl.py \
  --pretrained_model_name_or_path=stabilityai/stable-diffusion-xl-base-1.0 \
  --train_data_dir=/absolute/path/to/training/dataset \
  --output_dir=/absolute/path/to/gulab-lora-output \
  --resolution=1024 --train_batch_size=1 --gradient_accumulation_steps=4 \
  --learning_rate=1e-4 --max_train_steps=500 --checkpointing_steps=100
```

The command is a starting template, not a guarantee that flags remain identical across Diffusers versions. Check `--help` for the pinned version before launching. Begin with a short run and monitor GPU memory, sample quality and overfitting. Keep checkpoints and logs out of Git.

## Evaluation before calling it working

- Compare base model vs LoRA on a fixed prompt set.
- Check prompt adherence, visual defects, identity leakage and memorization.
- Verify the adapter's training data rights and intended use.
- Test generation/edit endpoints and failure paths.
- Record GPU, model revision, package versions, dataset manifest hash, seed and training parameters.
