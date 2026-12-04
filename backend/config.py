from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

MONGODB_URI: str = os.getenv("MONGODB_URI", "")
MONGODB_DB_NAME: str = os.getenv("MONGODB_DB_NAME", "agrivision_ai")
JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "dev-only-change-before-production")
JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
JWT_EXPIRE_MINUTES: int = int(os.getenv("JWT_EXPIRE_MINUTES", "60"))
OPENWEATHER_API_KEY: str = os.getenv("OPENWEATHER_API_KEY", "")

HF_MODEL_REPO: str = os.getenv("HF_MODEL_REPO", "latentlogic1/plant-disease-classifier-tf")
HF_MODEL_FILENAME: str = os.getenv("HF_MODEL_FILENAME", "plant_disease_model.keras")
HF_CLASS_NAMES_FILENAME: str = os.getenv("HF_CLASS_NAMES_FILENAME", "class_names.json")
HF_TOKEN: str | None = os.getenv("HF_TOKEN") or None

_raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
CORS_ORIGINS: list[str] = [o.strip() for o in _raw_origins.split(",") if o.strip()]
