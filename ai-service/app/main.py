import io
import logging
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

from .fusion_engine import analyze_multimodal_complaint, _cosine_sim
from .models_loader import registry

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Preload YOLOv8n, CLIP, and Multilingual MiniLM on startup
    registry.load_all()
    yield


app = FastAPI(
    title="JanSahayak AI - Local Pretrained Multimodal Service",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {
        "success": True,
        "service": "janshayak-ai-ml",
        **registry.status(),
    }


@app.post("/analyze")
async def analyze_complaint(
    text: str = Form(default=""),
    voice_transcript: str = Form(default=""),
    image: Optional[UploadFile] = File(default=None),
):
    pil_image = None
    if image is not None:
        raw_bytes = await image.read()
        if raw_bytes:
            pil_image = Image.open(io.BytesIO(raw_bytes)).convert("RGB")

    analysis = analyze_multimodal_complaint(
        text=text,
        voice_transcript=voice_transcript,
        pil_image=pil_image,
    )
    return {
        "success": True,
        "data": analysis,
    }


@app.post("/similarity")
async def semantic_similarity(
    text_a: str = Form(...),
    text_b: str = Form(...),
):
    if registry.text_model is None:
        return {"success": False, "similarity": 0.0, "reason": "Text encoder not loaded"}

    emb_a, emb_b = registry.text_model.encode([text_a, text_b], convert_to_numpy=True)
    sim = _cosine_sim(emb_a, emb_b)
    return {
        "success": True,
        "similarity": round(float(sim), 4),
    }
