from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, EmailStr, Field


class UserRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    farm_name: str = Field(min_length=2, max_length=100)
    language: Literal["en", "hi"] = "en"


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserPublic(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    farm_name: str
    language: str
    created_at: str


class UserPreferencesUpdate(BaseModel):
    language: Literal["en", "hi"]


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class FarmCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    location: str = Field(min_length=2, max_length=120)
    total_acres: float = Field(gt=0, le=100000)


class FarmUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    location: str | None = Field(default=None, min_length=2, max_length=120)
    total_acres: float | None = Field(default=None, gt=0, le=100000)


class FieldCreate(BaseModel):
    farm_id: str = Field(min_length=1)
    name: str = Field(min_length=2, max_length=80)
    acreage: float = Field(gt=0, le=50000)
    soil_type: str = Field(min_length=2, max_length=60)
    ph: float = Field(ge=3.0, le=10.0)


class FieldUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    acreage: float | None = Field(default=None, gt=0, le=50000)
    soil_type: str | None = Field(default=None, min_length=2, max_length=60)
    ph: float | None = Field(default=None, ge=3.0, le=10.0)


class CropCreate(BaseModel):
    field_id: str = Field(min_length=1)
    name: str = Field(min_length=2, max_length=80)
    variety: str = Field(default="Standard", min_length=1, max_length=80)
    planting_date: str = Field(min_length=4, max_length=30)
    expected_harvest_date: str | None = Field(default=None, max_length=30)
    actual_harvest_date: str | None = Field(default=None, max_length=30)
    status: Literal["planned", "growing", "harvested"] = "growing"


class CropUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    variety: str | None = Field(default=None, min_length=1, max_length=80)
    planting_date: str | None = Field(default=None, min_length=4, max_length=30)
    expected_harvest_date: str | None = Field(default=None, max_length=30)
    actual_harvest_date: str | None = Field(default=None, max_length=30)
    status: Literal["planned", "growing", "harvested"] | None = None


class DiseaseScanCreate(BaseModel):
    field_id: str = Field(min_length=1)
    crop_name: str = Field(min_length=2, max_length=80)
    image_filename: str = Field(min_length=1, max_length=180)
    notes: str = Field(default="", max_length=500)


class ActivityCreate(BaseModel):
    field_id: str = Field(min_length=1)
    crop_id: str | None = Field(default=None, max_length=80)
    activity_type: Literal[
        "Irrigation",
        "Fertilization",
        "Treatment",
        "Observation",
        "Scouting",
        "Sowing",
        "Harvest",
    ]
    date: str = Field(min_length=4, max_length=30)
    quantity_or_dose: str | None = Field(default=None, max_length=100)
    notes: str = Field(min_length=2, max_length=1000)
    image_name: str | None = Field(default=None, max_length=180)
    image_data: str | None = Field(default=None, max_length=2_800_000)


class ExpenseCreate(BaseModel):
    crop_name: str = Field(default="General Farm", min_length=2, max_length=80)
    category: Literal["seeds", "labour", "fertilizer", "irrigation", "other"]
    amount: float = Field(gt=0, le=100_000_000)
    date: str = Field(min_length=4, max_length=30)
    description: str = Field(min_length=2, max_length=200)


class SaleCreate(BaseModel):
    crop_name: str = Field(min_length=2, max_length=80)
    harvested_qty_kg: float = Field(gt=0, le=10_000_000)
    sold_qty_kg: float = Field(gt=0, le=10_000_000)
    price_per_kg: float = Field(gt=0, le=100_000)
    date: str = Field(min_length=4, max_length=30)
    notes: str = Field(default="", max_length=200)


class CropRecommendationRequest(BaseModel):
    nitrogen: float = Field(ge=0, le=300)
    phosphorus: float = Field(ge=0, le=300)
    potassium: float = Field(ge=0, le=300)
    temperature: float = Field(ge=-5, le=55)
    humidity: float = Field(ge=0, le=100)
    ph: float = Field(ge=3.0, le=10.0)
    rainfall: float = Field(ge=0, le=1000)
    season: Literal["Kharif", "Rabi", "Zaid", "Perennial"] = "Kharif"
    water_availability: Literal["Low", "Moderate", "High"] = "Moderate"
    region: str = Field(default="Indo-Gangetic Plains", min_length=2, max_length=80)
    area_acres: float = Field(default=1.0, gt=0, le=10000)
