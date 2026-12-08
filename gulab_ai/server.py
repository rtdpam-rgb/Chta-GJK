from __future__ import annotations

import io
import os
import uuid
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from PIL import Image, UnidentifiedImageError

from .pipeline import GulabImagePipeline, save_png

OUTPUT_DIR = Path(os.getenv("GULAB_OUTPUT_DIR", "gulab_outputs"))
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
MODEL = GulabImagePipeline()
app = FastAPI(title="Gulab AI Model Lab", version="0.1.0",
              description="Experimental local image generation and image-to-image editing API.")


class GenerateRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    negative_prompt: str = Field(default="", max_length=1000)
    steps: int = Field(default=25, ge=1, le=60)
    width: int = Field(default=1024)
    height: int = Field(default=1024)
    seed: int | None = None


@app.get("/health")
def health() -> dict:
    return {"ok": True, "model_loaded": MODEL.loaded, "model_id": MODEL.model_id}


@app.post("/generate")
def generate(request: GenerateRequest) -> dict:
    try:
        image = MODEL.generate(request.prompt, negative_prompt=request.negative_prompt,
                               steps=request.steps, width=request.width,
                               height=request.height, seed=request.seed)
        filename = f"gulab-{uuid.uuid4().hex}.png"
        save_png(image, OUTPUT_DIR / filename)
        return {"ok": True, "model": MODEL.model_id, "file": filename,
                "caption": request.prompt, "download": f"/images/{filename}"}
    except (ValueError, RuntimeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Generation failed: {exc}") from exc


@app.post("/edit")
async def edit(prompt: str = Form(...), image: UploadFile = File(...),
               strength: float = Form(0.65), steps: int = Form(25),
               seed: int | None = Form(None)) -> dict:
    if image.content_type not in {"image/png", "image/jpeg", "image/webp"}:
        raise HTTPException(status_code=415, detail="Upload PNG, JPEG or WEBP.")
    raw = await image.read(10 * 1024 * 1024 + 1)
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image must be 10 MB or smaller.")
    try:
        with Image.open(io.BytesIO(raw)) as source:
            source.load()
            result = MODEL.edit(source, prompt, strength=strength, steps=steps, seed=seed)
        filename = f"gulab-edit-{uuid.uuid4().hex}.png"
        save_png(result, OUTPUT_DIR / filename)
        return {"ok": True, "model": MODEL.model_id, "file": filename,
                "caption": prompt, "download": f"/images/{filename}"}
    except (ValueError, UnidentifiedImageError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Editing failed: {exc}") from exc


@app.get("/images/{filename}")
def get_image(filename: str):
    if not filename.endswith(".png") or Path(filename).name != filename:
        raise HTTPException(status_code=400, detail="Invalid image filename.")
    target = OUTPUT_DIR / filename
    if not target.is_file():
        raise HTTPException(status_code=404, detail="Image not found.")
    return FileResponse(target, media_type="image/png", filename=filename)
