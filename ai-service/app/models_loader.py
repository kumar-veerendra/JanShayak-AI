import logging
from typing import Optional

logger = logging.getLogger("janshayak.ai.loader")


class ModelRegistry:
    """
    Lazy singleton registry for local pretrained AI/ML models:
      1. YOLOv8n (Ultralytics) - scene object & traffic/crowd hazard context detection
      2. CLIP (openai/clip-vit-base-patch32) - zero-shot civic issue image classification
      3. Multilingual MiniLM (paraphrase-multilingual-MiniLM-L12-v2) - EN/HI/BN/mixed semantic embeddings
    """

    def __init__(self):
        self.yolo_model = None
        self.clip_model = None
        self.clip_processor = None
        self.text_model = None
        self.device = "cpu"
        self.load_errors = {}

    def load_all(self):
        import torch

        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        logger.info("Initializing pretrained models on device=%s", self.device)

        self._load_yolo()
        self._load_clip()
        self._load_text_encoder()

    def _load_yolo(self):
        if self.yolo_model is not None:
            return
        try:
            from ultralytics import YOLO

            self.yolo_model = YOLO("yolov8n.pt")
            logger.info("Loaded YOLOv8n pretrained model")
        except Exception as exc:
            self.load_errors["yolov8"] = str(exc)
            logger.warning("Failed to load YOLOv8n: %s", exc)

    def _load_clip(self):
        if self.clip_model is not None and self.clip_processor is not None:
            return
        try:
            from transformers import CLIPModel, CLIPProcessor

            model_id = "openai/clip-vit-base-patch32"
            self.clip_processor = CLIPProcessor.from_pretrained(model_id)
            self.clip_model = CLIPModel.from_pretrained(model_id).to(self.device)
            self.clip_model.eval()
            logger.info("Loaded CLIP zero-shot vision model (%s)", model_id)
        except Exception as exc:
            self.load_errors["clip"] = str(exc)
            logger.warning("Failed to load CLIP: %s", exc)

    def _load_text_encoder(self):
        if self.text_model is not None:
            return
        try:
            from sentence_transformers import SentenceTransformer

            model_id = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
            self.text_model = SentenceTransformer(model_id, device=self.device)
            logger.info("Loaded Multilingual Sentence Transformer (%s)", model_id)
        except Exception as exc:
            self.load_errors["multilingual_minilm"] = str(exc)
            logger.warning("Failed to load Multilingual MiniLM: %s", exc)

    def status(self):
        return {
            "device": self.device,
            "models": {
                "yolov8n": self.yolo_model is not None,
                "clip_vit_b32": self.clip_model is not None,
                "multilingual_minilm": self.text_model is not None,
            },
            "errors": self.load_errors,
        }


registry = ModelRegistry()
