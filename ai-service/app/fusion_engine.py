import re
import time
from typing import Any, Dict, List, Optional
import numpy as np
from PIL import Image

from .models_loader import registry

CIVIC_CATEGORIES = [
    "pothole",
    "garbage",
    "street_light",
    "water_drainage",
    "electric_hazard",
    "construction_debris",
    "stagnant_water",
    "other",
]

CLIP_CATEGORY_PROMPTS = {
    "pothole": "a photo of a pothole, broken asphalt, or deep crater on a street road",
    "garbage": "a photo of a garbage dump, overflowing trash bin, or waste pile on the roadside",
    "street_light": "a photo of a broken, damaged, or unlit street light lamp post on a road",
    "water_drainage": "a photo of an overflowing sewer, clogged street drain, or leaking water pipe",
    "electric_hazard": "a photo of exposed electrical wires, hanging cables, or sparking electric pole",
    "construction_debris": "a photo of construction rubble, sand, bricks, or debris blocking a road",
    "stagnant_water": "a photo of stagnant dirty water puddle or waterlogging accumulated on a street",
    "other": "a photo of a general urban street or public park maintenance issue",
}

MULTILINGUAL_CATEGORY_PROTOTYPES = {
    "pothole": [
        "deep pothole crater on road causing traffic hazard",
        "sadak par bada gadda toot gayi hai road damage",
        "রাস্তায় বড় গর্ত হয়েছে রাস্তা ভাঙা",
    ],
    "garbage": [
        "garbage dump overflowing waste bin foul smell on street",
        "kachra jama hai kooda ghar safai nahi hui",
        "রাস্তার পাশে আবর্জনা ও ময়লা জমে আছে",
    ],
    "street_light": [
        "street light not working dark road broken lamp post",
        "street light kharab hai andhera rehta hai khamba batti band",
        "রাস্তার আলো জ্বলছে না অন্ধকার রাস্তা",
    ],
    "water_drainage": [
        "blocked drainage sewer overflowing leaking water pipeline",
        "nala jaam hai ganda paani beh raha hai pipe leak",
        "নর্দমা বন্ধ হয়ে জল উপচে পড়ছে জলের পাইপ ফাটা",
    ],
    "electric_hazard": [
        "exposed live electric wire hanging cable sparking transformer",
        "khula bijli ka tar latak raha hai current ka khatra",
        "খোলা বিদ্যুতের তার ঝুলছে শক লাগার ভয়",
    ],
    "construction_debris": [
        "construction debris rubble bricks sand blocking public road",
        "road par malba aur eent patthar pada hai rasta band",
        "রাস্তার উপর ইট বালি ও ভাঙাচোরা জমে রাস্তা আটকে আছে",
    ],
    "stagnant_water": [
        "stagnant water logging puddle mosquito breeding on street",
        "paani jama hua hai jal bharav machhar badh rahe hain",
        "রাস্তায় জল জমে আছে মশার উপদ্রব বাড়ছে",
    ],
    "other": [
        "general neighborhood civic maintenance request",
        "samanya nagrik samasya sudhar ki zarurat",
        "সাধারণ নাগরিক সমস্যা ও রক্ষণাবেক্ষণ",
    ],
}

SEVERITY_PROTOTYPES = {
    "High": [
        "dangerous emergency accident risk live electric wire sparking fire deep crater near school or hospital",
        "khatarnak haadsa ho sakta hai khula bijli tar bada gadda school ke paas",
        "ভয়ানক দুর্ঘটনার আশঙ্কা খোলা বিদ্যুতের তার স্কুলের সামনে বড় গর্ত",
    ],
    "Medium": [
        "broken street light garbage pile overflowing drain water leak affecting daily commuters",
        "kachra jama hai nala band hai street light nahi chal rahi",
        "ময়লা জমে আছে নর্দমা বন্ধ রাস্তার বাতি খারাপ",
    ],
    "Low": [
        "minor crack faded paint slight dirt routine cosmetic maintenance",
        "chhota sa darar halka sa kaam mamuli samasya",
        "সামান্য ফাটল ছোটখাটো মেরামতি প্রয়োজন",
    ],
}

HAZARD_SCENE_OBJECTS = {"person", "car", "motorcycle", "bus", "truck", "bicycle"}

_CATEGORY_EMBEDS_CACHE = None
_SEVERITY_EMBEDS_CACHE = None


def detect_script_language(text: str) -> str:
    if not text or not text.strip():
        return "none"
    has_devanagari = bool(re.search(r"[\u0900-\u097F]", text))
    has_bengali = bool(re.search(r"[\u0980-\u09FF]", text))
    has_latin = bool(re.search(r"[a-zA-Z]", text))

    if has_devanagari and has_latin:
        return "hindi_english_mixed"
    if has_bengali and has_latin:
        return "bengali_english_mixed"
    if has_devanagari:
        return "hindi"
    if has_bengali:
        return "bengali"

    hinglish_markers = ("gadda", "kachra", "bijli", "nala", "paani", "sadak", "khamba", "khatra", "rasta", "batti")
    lower = text.lower()
    if any(tok in lower for tok in hinglish_markers):
        return "hinglish_or_banglish"
    return "english"


def _cosine_sim(vec_a: np.ndarray, vec_b: np.ndarray) -> float:
    denom = float(np.linalg.norm(vec_a) * np.linalg.norm(vec_b))
    if denom == 0.0:
        return 0.0
    return float(np.dot(vec_a, vec_b) / denom)


def _softmax(scores: Dict[str, float], temperature: float = 1.0) -> Dict[str, float]:
    keys = list(scores.keys())
    vals = np.array([scores[k] / max(temperature, 1e-6) for k in keys], dtype=np.float32)
    vals = vals - np.max(vals)
    exp_vals = np.exp(vals)
    probs = exp_vals / np.sum(exp_vals)
    return {k: float(probs[i]) for i, k in enumerate(keys)}


def _get_category_embeddings():
    global _CATEGORY_EMBEDS_CACHE
    if _CATEGORY_EMBEDS_CACHE is not None or registry.text_model is None:
        return _CATEGORY_EMBEDS_CACHE

    cache = {}
    for cat, phrases in MULTILINGUAL_CATEGORY_PROTOTYPES.items():
        embs = registry.text_model.encode(phrases, convert_to_numpy=True)
        cache[cat] = np.mean(embs, axis=0)
    _CATEGORY_EMBEDS_CACHE = cache
    return _CATEGORY_EMBEDS_CACHE


def _get_severity_embeddings():
    global _SEVERITY_EMBEDS_CACHE
    if _SEVERITY_EMBEDS_CACHE is not None or registry.text_model is None:
        return _SEVERITY_EMBEDS_CACHE

    cache = {}
    for level, phrases in SEVERITY_PROTOTYPES.items():
        embs = registry.text_model.encode(phrases, convert_to_numpy=True)
        cache[level] = np.mean(embs, axis=0)
    _SEVERITY_EMBEDS_CACHE = cache
    return _SEVERITY_EMBEDS_CACHE


def run_yolo_detection(pil_image: Image.Image) -> List[Dict[str, Any]]:
    if registry.yolo_model is None:
        return []
    try:
        results = registry.yolo_model.predict(pil_image, conf=0.25, verbose=False)
        counts: Dict[str, Dict[str, Any]] = {}
        for r in results:
            if r.boxes is None:
                continue
            names = r.names
            for box in r.boxes:
                cls_idx = int(box.cls[0])
                conf = float(box.conf[0])
                label = names.get(cls_idx, str(cls_idx))
                if label not in counts:
                    counts[label] = {"label": label, "count": 0, "maxConfidence": 0.0}
                counts[label]["count"] += 1
                counts[label]["maxConfidence"] = max(counts[label]["maxConfidence"], round(conf, 2))
        return sorted(counts.values(), key=lambda x: (-x["count"], -x["maxConfidence"]))[:8]
    except Exception:
        return []


def run_clip_classification(pil_image: Image.Image) -> Dict[str, float]:
    if registry.clip_model is None or registry.clip_processor is None:
        return {}
    import torch

    try:
        rgb_image = pil_image.convert("RGB")
        # Guard against 1x1 / tiny synthetic test images where HF image processor misreads channel dims
        if min(rgb_image.size) < 16:
            rgb_image = rgb_image.resize((max(32, rgb_image.width), max(32, rgb_image.height)))

        prompts = [CLIP_CATEGORY_PROMPTS[c] for c in CIVIC_CATEGORIES]
        inputs = registry.clip_processor(text=prompts, images=rgb_image, return_tensors="pt", padding=True)
        inputs = {k: v.to(registry.device) for k, v in inputs.items()}

        with torch.no_grad():
            outputs = registry.clip_model(**inputs)
            logits = outputs.logits_per_image[0].detach().cpu().numpy()

        exp_vals = np.exp(logits - np.max(logits))
        probs = exp_vals / np.sum(exp_vals)
        return {CIVIC_CATEGORIES[i]: float(probs[i]) for i in range(len(CIVIC_CATEGORIES))}
    except Exception:
        return {}


def run_multilingual_text_analysis(combined_text: str) -> Dict[str, Any]:
    if not combined_text.strip() or registry.text_model is None:
        return {"categoryProbs": {}, "severityProbs": {}}

    query_emb = registry.text_model.encode(combined_text, convert_to_numpy=True)
    cat_embeds = _get_category_embeddings() or {}
    sev_embeds = _get_severity_embeddings() or {}

    cat_sims = {cat: _cosine_sim(query_emb, emb) for cat, emb in cat_embeds.items()}
    sev_sims = {lvl: _cosine_sim(query_emb, emb) for lvl, emb in sev_embeds.items()}

    return {
        "categoryProbs": _softmax(cat_sims, temperature=0.12) if cat_sims else {},
        "severityProbs": _softmax(sev_sims, temperature=0.15) if sev_sims else {},
    }


def analyze_multimodal_complaint(
    text: str = "",
    voice_transcript: str = "",
    pil_image: Optional[Image.Image] = None,
) -> Dict[str, Any]:
    start = time.perf_counter()

    combined_text = " ".join(p.strip() for p in [text, voice_transcript] if p and p.strip())
    detected_language = detect_script_language(combined_text)

    modalities_used = []
    if text and text.strip():
        modalities_used.append("text")
    if voice_transcript and voice_transcript.strip():
        modalities_used.append("voice")
    if pil_image is not None:
        modalities_used.append("image")

    clip_probs: Dict[str, float] = {}
    yolo_objects: List[Dict[str, Any]] = []
    if pil_image is not None:
        clip_probs = run_clip_classification(pil_image)
        yolo_objects = run_yolo_detection(pil_image)

    text_analysis = run_multilingual_text_analysis(combined_text)
    text_probs: Dict[str, float] = text_analysis.get("categoryProbs", {})
    sev_probs: Dict[str, float] = text_analysis.get("severityProbs", {})

    # Multimodal probability fusion
    fused_scores: Dict[str, float] = {}
    for cat in CIVIC_CATEGORIES:
        img_p = clip_probs.get(cat, 0.0)
        txt_p = text_probs.get(cat, 0.0)
        if clip_probs and text_probs:
            fused_scores[cat] = 0.52 * txt_p + 0.48 * img_p
        elif clip_probs:
            fused_scores[cat] = img_p
        elif text_probs:
            fused_scores[cat] = txt_p
        else:
            fused_scores[cat] = 1.0 / len(CIVIC_CATEGORIES)

    sorted_cats = sorted(fused_scores.items(), key=lambda x: x[1], reverse=True)
    predicted_category, top_conf = sorted_cats[0]
    top_categories = [
        {"category": cat, "confidence": round(score, 3)}
        for cat, score in sorted_cats[:3]
    ]

    # Severity calculation combining ML text probabilities + category risk + YOLOv8 scene exposure
    base_risk = {
        "electric_hazard": 82,
        "pothole": 55,
        "water_drainage": 54,
        "stagnant_water": 50,
        "street_light": 48,
        "garbage": 48,
        "construction_debris": 45,
        "other": 32,
    }.get(predicted_category, 45)

    score = float(base_risk)
    reasons: List[str] = []

    if clip_probs:
        top_img_cat = max(clip_probs, key=clip_probs.get)
        reasons.append(
            f"CLIP vision classified photo as '{top_img_cat}' ({round(clip_probs[top_img_cat] * 100)}% visual match)"
        )

    if text_probs:
        top_txt_cat = max(text_probs, key=text_probs.get)
        reasons.append(
            f"Multilingual Transformer ({detected_language}) matched text/voice to '{top_txt_cat}' ({round(text_probs[top_txt_cat] * 100)}%)"
        )

    # Severity shift from Multilingual Transformer
    if sev_probs:
        high_p = sev_probs.get("High", 0.0)
        low_p = sev_probs.get("Low", 0.0)
        if high_p >= 0.45:
            score = max(score + 22, 78)
            reasons.append(f"Semantic urgency score High ({round(high_p * 100)}%)")
        elif low_p >= 0.55 and predicted_category != "electric_hazard":
            score = min(score - 18, 35)
            reasons.append(f"Semantic urgency indicates minor maintenance ({round(low_p * 100)}%)")

    # Safety guardrail keywords (EN + Hinglish)
    lower_text = combined_text.lower()
    critical_terms = ["accident", "exposed wire", "spark", "fire", "school", "hospital", "khatra", "current", "manhole"]
    matched_critical = [kw for kw in critical_terms if kw in lower_text]
    if matched_critical:
        score = max(score + 20, 82)
        reasons.append(f"Critical safety context detected: {', '.join(matched_critical[:3])}")

    # YOLOv8 scene hazard boost
    exposed_objects = [obj for obj in yolo_objects if obj["label"] in HAZARD_SCENE_OBJECTS]
    if exposed_objects:
        total_exposed = sum(o["count"] for o in exposed_objects)
        summary = ", ".join(f"{o['count']} {o['label']}" for o in exposed_objects[:3])
        boost = min(15, total_exposed * 4)
        score += boost
        reasons.append(f"YOLOv8 detected active street exposure ({summary}) (+{boost} priority)")
    elif yolo_objects:
        summary = ", ".join(f"{o['count']} {o['label']}" for o in yolo_objects[:3])
        reasons.append(f"YOLOv8 detected scene objects: {summary}")

    final_score = int(max(10, min(100, round(score))))
    if final_score >= 75:
        severity_level = "High"
    elif final_score <= 38:
        severity_level = "Low"
    else:
        severity_level = "Medium"

    latency_ms = int((time.perf_counter() - start) * 1000)

    return {
        "predictedCategory": predicted_category,
        "confidence": round(float(top_conf), 3),
        "topCategories": top_categories,
        "severity": {
            "level": severity_level,
            "score": final_score,
            "method": "pretrained_ml",
            "reasons": reasons,
        },
        "detectedLanguage": detected_language,
        "modalitiesUsed": modalities_used,
        "detectedObjects": yolo_objects,
        "reasons": reasons,
        "modelInfo": {
            "vision": "openai/clip-vit-base-patch32" if clip_probs else None,
            "detector": "yolov8n" if registry.yolo_model is not None else None,
            "text": "paraphrase-multilingual-MiniLM-L12-v2" if text_probs else None,
        },
        "latencyMs": latency_ms,
    }
