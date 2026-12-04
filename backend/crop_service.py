from __future__ import annotations

from pathlib import Path
from typing import Any

import joblib
import numpy as np

AI_MODELS_DIR = Path(__file__).resolve().parent.parent / "ai_models"
CROP_MODEL_PATH = AI_MODELS_DIR / "crop_recommendation_rf.joblib"

_bundle: dict[str, Any] | None = None

# Reference agronomic & economic baseline estimates per acre (INR).
# These are indicative planning benchmarks, NOT guaranteed market or harvest outcomes.
CROP_PROFILES: dict[str, dict[str, Any]] = {
    "rice": {"seasons": ["Kharif"], "water": "High", "ph": (5.0, 7.5), "yield_qtl": 22.0, "cost": 18500, "price": 2300},
    "maize": {"seasons": ["Kharif", "Rabi"], "water": "Moderate", "ph": (5.5, 7.5), "yield_qtl": 20.0, "cost": 14000, "price": 2100},
    "chickpea": {"seasons": ["Rabi"], "water": "Low", "ph": (6.0, 8.5), "yield_qtl": 8.0, "cost": 11000, "price": 5400},
    "kidneybeans": {"seasons": ["Kharif", "Rabi"], "water": "Moderate", "ph": (5.5, 6.5), "yield_qtl": 7.5, "cost": 13500, "price": 6800},
    "pigeonpeas": {"seasons": ["Kharif"], "water": "Low", "ph": (5.0, 7.5), "yield_qtl": 7.0, "cost": 11500, "price": 7000},
    "mothbeans": {"seasons": ["Kharif", "Zaid"], "water": "Low", "ph": (5.0, 8.5), "yield_qtl": 4.5, "cost": 8000, "price": 6200},
    "mungbean": {"seasons": ["Kharif", "Zaid"], "water": "Low", "ph": (6.0, 7.5), "yield_qtl": 5.0, "cost": 9000, "price": 7800},
    "blackgram": {"seasons": ["Kharif", "Zaid"], "water": "Low", "ph": (6.2, 7.8), "yield_qtl": 5.2, "cost": 9200, "price": 7200},
    "lentil": {"seasons": ["Rabi"], "water": "Low", "ph": (6.0, 7.8), "yield_qtl": 6.0, "cost": 9800, "price": 6400},
    "pomegranate": {"seasons": ["Perennial", "Rabi"], "water": "Moderate", "ph": (5.5, 7.5), "yield_qtl": 40.0, "cost": 45000, "price": 4500},
    "banana": {"seasons": ["Perennial", "Kharif"], "water": "High", "ph": (5.5, 7.0), "yield_qtl": 180.0, "cost": 55000, "price": 1200},
    "mango": {"seasons": ["Perennial", "Zaid"], "water": "Moderate", "ph": (5.0, 7.2), "yield_qtl": 35.0, "cost": 28000, "price": 3800},
    "grapes": {"seasons": ["Perennial", "Rabi"], "water": "Moderate", "ph": (5.5, 6.8), "yield_qtl": 80.0, "cost": 75000, "price": 3200},
    "watermelon": {"seasons": ["Zaid"], "water": "Moderate", "ph": (6.0, 7.0), "yield_qtl": 110.0, "cost": 22000, "price": 900},
    "muskmelon": {"seasons": ["Zaid"], "water": "Moderate", "ph": (6.0, 7.0), "yield_qtl": 70.0, "cost": 20000, "price": 1400},
    "apple": {"seasons": ["Perennial", "Rabi"], "water": "Moderate", "ph": (5.5, 6.8), "yield_qtl": 45.0, "cost": 48000, "price": 4200},
    "orange": {"seasons": ["Perennial", "Rabi"], "water": "Moderate", "ph": (5.5, 7.8), "yield_qtl": 50.0, "cost": 32000, "price": 2600},
    "papaya": {"seasons": ["Perennial", "Kharif"], "water": "High", "ph": (6.0, 7.2), "yield_qtl": 160.0, "cost": 42000, "price": 1100},
    "coconut": {"seasons": ["Perennial"], "water": "High", "ph": (5.2, 6.8), "yield_qtl": 45.0, "cost": 26000, "price": 2800},
    "cotton": {"seasons": ["Kharif"], "water": "Moderate", "ph": (6.0, 8.0), "yield_qtl": 9.5, "cost": 19000, "price": 6600},
    "jute": {"seasons": ["Kharif"], "water": "High", "ph": (6.0, 7.5), "yield_qtl": 12.0, "cost": 15000, "price": 4800},
    "coffee": {"seasons": ["Perennial"], "water": "High", "ph": (6.0, 7.5), "yield_qtl": 5.5, "cost": 32000, "price": 14500},
}

WATER_RANK = {"Low": 1, "Moderate": 2, "High": 3}

REGION_FAVORED_CROPS: dict[str, set[str]] = {
    "Indo-Gangetic Plains": {"rice", "maize", "chickpea", "lentil", "mungbean", "mango", "banana", "papaya", "watermelon", "muskmelon"},
    "Central Plateau & Hills": {"chickpea", "pigeonpeas", "cotton", "maize", "mungbean", "blackgram", "lentil", "orange", "pomegranate"},
    "Western Dry & Arid": {"mothbeans", "chickpea", "mungbean", "pigeonpeas", "cotton", "pomegranate", "watermelon", "muskmelon"},
    "Southern Peninsular": {"rice", "maize", "cotton", "coconut", "banana", "coffee", "mango", "papaya", "pomegranate", "blackgram"},
    "Coastal & Deltaic": {"rice", "coconut", "jute", "banana", "papaya", "blackgram", "mungbean"},
}


def is_crop_model_available() -> bool:
    return CROP_MODEL_PATH.exists()


def _load_crop_bundle() -> dict[str, Any]:
    global _bundle
    if not is_crop_model_available():
        raise FileNotFoundError(
            "Crop recommendation model not found. Train it with ai_models/train_crop_recommendation.py."
        )
    if _bundle is None:
        _bundle = joblib.load(CROP_MODEL_PATH)
    return _bundle


def _evaluate_crop(
    crop_key: str,
    ml_prob: float,
    season: str,
    water_availability: str,
    ph: float,
    region: str,
    area_acres: float,
) -> dict[str, Any]:
    profile = CROP_PROFILES.get(
        crop_key,
        {"seasons": ["Kharif", "Rabi"], "water": "Moderate", "ph": (5.5, 7.5), "yield_qtl": 10.0, "cost": 15000, "price": 3000},
    )

    reasons: list[str] = []
    penalty = 0.0

    # Regional agro-climatic suitability
    favored = REGION_FAVORED_CROPS.get(region)
    if favored is not None and crop_key not in favored:
        penalty += 12.0
        reasons.append(f"Regional note: {crop_key.title()} is less common in {region}.")

    # Season compatibility
    if season not in profile["seasons"]:
        penalty += 22.0
        reasons.append(f"Season mismatch: typically grown in {', '.join(profile['seasons'])}, not {season}.")

    # Water availability compatibility
    needed_rank = WATER_RANK[profile["water"]]
    avail_rank = WATER_RANK[water_availability]
    if avail_rank < needed_rank:
        gap = needed_rank - avail_rank
        penalty += 18.0 * gap
        reasons.append(f"Water stress risk: requires {profile['water']} water, but {water_availability} selected.")

    # Soil pH check
    ph_min, ph_max = profile["ph"]
    if ph < ph_min or ph > ph_max:
        penalty += 10.0
        reasons.append(f"Soil pH {ph} is outside ideal {ph_min}–{ph_max} range.")

    # Combine ML probability (0–100) with agronomic suitability
    base_score = 45.0 + (ml_prob * 55.0)
    suitability_score = round(max(10.0, min(99.0, base_score - penalty)), 1)

    if penalty >= 25.0 or ml_prob < 0.15:
        risk_level = "High"
    elif penalty >= 10.0 or ml_prob < 0.45:
        risk_level = "Moderate"
    else:
        risk_level = "Low"
        if not reasons:
            reasons.append("Strong NPK, pH, season, and water alignment.")

    est_yield_qtl = round(profile["yield_qtl"] * area_acres, 1)
    est_expenses = round(profile["cost"] * area_acres)
    est_revenue = round(est_yield_qtl * profile["price"])
    est_profit = est_revenue - est_expenses

    return {
        "crop": crop_key.title(),
        "ml_probability_pct": round(ml_prob * 100, 1),
        "suitability_score": suitability_score,
        "risk_level": risk_level,
        "risk_notes": reasons,
        "preferred_seasons": profile["seasons"],
        "water_requirement": profile["water"],
        "estimates": {
            "is_estimate": True,
            "yield_qtl": est_yield_qtl,
            "expenses_inr": est_expenses,
            "revenue_inr": est_revenue,
            "profit_inr": est_profit,
        },
    }


def recommend_crops(
    nitrogen: float,
    phosphorus: float,
    potassium: float,
    temperature: float,
    humidity: float,
    ph: float,
    rainfall: float,
    season: str = "Kharif",
    water_availability: str = "Moderate",
    region: str = "Indo-Gangetic Plains",
    area_acres: float = 1.0,
) -> dict[str, Any]:
    bundle = _load_crop_bundle()
    model = bundle["model"]
    classes: list[str] = list(model.classes_)

    features = np.array(
        [[nitrogen, phosphorus, potassium, temperature, humidity, ph, rainfall]],
        dtype=np.float64,
    )
    probs = model.predict_proba(features)[0]
    top_indices = np.argsort(probs)[::-1][:5]

    candidates = [
        _evaluate_crop(
            crop_key=str(classes[idx]).lower(),
            ml_prob=float(probs[idx]),
            season=season,
            water_availability=water_availability,
            ph=ph,
            region=region,
            area_acres=area_acres,
        )
        for idx in top_indices
    ]
    candidates.sort(key=lambda c: c["suitability_score"], reverse=True)

    return {
        "region": region,
        "season": season,
        "water_availability": water_availability,
        "area_acres": area_acres,
        "recommended_crop": candidates[0]["crop"],
        "confidence": candidates[0]["suitability_score"],
        "recommendations": candidates,
        "assumptions": [
            "ML probabilities come from the Scikit-learn RandomForestClassifier trained on NPK, pH, temperature, humidity, and rainfall.",
            "Yield (quintals/acre), input expenses, and mandi prices (INR) are indicative baseline estimates for comparison only.",
            "Actual farm profit depends on seed variety, pest incidence, irrigation efficiency, and local market prices.",
        ],
    }
