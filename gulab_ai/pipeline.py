from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from PIL import Image

DEFAULT_MODEL_ID = os.getenv("GULAB_MODEL_ID", "stabilityai/stable-diffusion-xl-base-1.0")


class GulabImagePipeline:
    """Lazy adapter for a pretrained Diffusers text-to-image pipeline."""

    def __init__(self, model_id: str = DEFAULT_MODEL_ID, pipeline: Any | None = None):
        self.model_id = model_id
        self._pipeline = pipeline

    @property
    def loaded(self) -> bool:
        return self._pipeline is not None

    def load(self) -> Any:
        if self._pipeline is None:
            import torch
            from diffusers import AutoPipelineForText2Image

            dtype = torch.float16 if torch.cuda.is_available() else torch.float32
            kwargs: dict[str, Any] = {"torch_dtype": dtype, "use_safetensors": True}
            if torch.cuda.is_available():
                kwargs["variant"] = "fp16"
            self._pipeline = AutoPipelineForText2Image.from_pretrained(self.model_id, **kwargs)
            if torch.cuda.is_available():
                self._pipeline = self._pipeline.to("cuda")
            else:
                self._pipeline = self._pipeline.to("cpu")
        return self._pipeline

    @staticmethod
    def _validate_prompt(prompt: str) -> str:
        prompt = prompt.strip()
        if not prompt:
            raise ValueError("Prompt cannot be empty.")
        if len(prompt) > 2000:
            raise ValueError("Prompt must be 2,000 characters or fewer.")
        return prompt

    @staticmethod
    def _validate_dimensions(width: int, height: int) -> None:
        if width not in (512, 768, 1024) or height not in (512, 768, 1024):
            raise ValueError("Width and height must each be 512, 768, or 1024.")
        if width * height > 1024 * 1024:
            raise ValueError("Requested image size is too large.")

    def generate(self, prompt: str, *, negative_prompt: str = "", steps: int = 25,
                 width: int = 1024, height: int = 1024, seed: int | None = None) -> Image.Image:
        prompt = self._validate_prompt(prompt)
        self._validate_dimensions(width, height)
        if not 1 <= steps <= 60:
            raise ValueError("Steps must be between 1 and 60.")
        pipe = self.load()
        kwargs: dict[str, Any] = {
            "prompt": prompt, "negative_prompt": negative_prompt[:1000],
            "num_inference_steps": steps, "width": width, "height": height,
        }
        if seed is not None:
            import torch
            kwargs["generator"] = torch.Generator(device="cuda" if torch.cuda.is_available() else "cpu").manual_seed(seed)
        result = pipe(**kwargs)
        return result.images[0].convert("RGB")

    def edit(self, image: Image.Image, prompt: str, *, strength: float = 0.65,
             steps: int = 25, seed: int | None = None) -> Image.Image:
        prompt = self._validate_prompt(prompt)
        if not 0.1 <= strength <= 0.95:
            raise ValueError("Strength must be between 0.1 and 0.95.")
        if not 1 <= steps <= 60:
            raise ValueError("Steps must be between 1 and 60.")
        from diffusers import AutoPipelineForImage2Image
        import torch

        if self._pipeline is None:
            dtype = torch.float16 if torch.cuda.is_available() else torch.float32
            self._pipeline = AutoPipelineForImage2Image.from_pretrained(
                self.model_id, torch_dtype=dtype, use_safetensors=True
            )
            self._pipeline = self._pipeline.to("cuda" if torch.cuda.is_available() else "cpu")
        pipe = self._pipeline
        image = image.convert("RGB").resize((1024, 1024))
        kwargs: dict[str, Any] = {
            "prompt": prompt, "image": image, "strength": strength,
            "num_inference_steps": steps,
        }
        if seed is not None:
            kwargs["generator"] = torch.Generator(device="cuda" if torch.cuda.is_available() else "cpu").manual_seed(seed)
        return pipe(**kwargs).images[0].convert("RGB")


def save_png(image: Image.Image, output: str | Path) -> Path:
    target = Path(output)
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, format="PNG", optimize=True)
    return target
