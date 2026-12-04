from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

import config
import crop_service
import disease_service
import weather_service
from auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from database import (
    close_mongo_connection,
    connect_to_mongo,
    get_database,
    is_mongodb_configured,
)
from schemas import (
    ActivityCreate,
    AuthTokenResponse,
    CropCreate,
    CropRecommendationRequest,
    CropUpdate,
    DiseaseScanCreate,
    ExpenseCreate,
    FarmCreate,
    FarmUpdate,
    FieldCreate,
    FieldUpdate,
    SaleCreate,
    UserLogin,
    UserPreferencesUpdate,
    UserPublic,
    UserRegister,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await connect_to_mongo()
    if crop_service.is_crop_model_available():
        crop_service._load_crop_bundle()
    disease_service.initialize_disease_model()
    yield
    await close_mongo_connection()


app = FastAPI(
    title="AgriVision-AI API",
    description="MongoDB Atlas + JWT authenticated backend for AgriVision AI.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(PyMongoError)
async def pymongo_exception_handler(_request: Request, exc: PyMongoError):
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "detail": (
                "Cannot reach MongoDB Atlas (connection timed out on port 27017). "
                "Verify your Atlas cluster is active, your IP is whitelisted, and outbound port 27017 is open."
            ),
            "error": type(exc).__name__,
        },
    )


def _serialize_doc(doc: dict) -> dict:
    out = dict(doc)
    if "_id" in out:
        out["id"] = str(out.pop("_id"))
    return out


def _to_object_id_or_str(raw_id: str):
    return ObjectId(raw_id) if ObjectId.is_valid(raw_id) else raw_id


def _user_public(user_doc: dict) -> UserPublic:
    return UserPublic(
        id=str(user_doc.get("_id", user_doc.get("id"))),
        full_name=user_doc["full_name"],
        email=user_doc["email"],
        farm_name=user_doc["farm_name"],
        language=user_doc.get("language", "en"),
        created_at=user_doc["created_at"],
    )


async def _assert_owned_parent(collection: str, parent_id: str, owner_id: str, label: str) -> None:
    db = get_database()
    doc = await db[collection].find_one(
        {"_id": _to_object_id_or_str(parent_id), "owner_id": owner_id}
    )
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"{label} not found or does not belong to your account.",
        )


async def _list_owned(collection: str, owner_id: str) -> list[dict]:
    db = get_database()
    cursor = db[collection].find({"owner_id": owner_id}).sort("created_at", -1)
    docs = await cursor.to_list(length=200)
    return [_serialize_doc(d) for d in docs]


async def _create_owned(collection: str, owner_id: str, data: dict) -> dict:
    db = get_database()
    doc = {
        **data,
        "owner_id": owner_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    res = await db[collection].insert_one(doc)
    doc["_id"] = res.inserted_id
    return _serialize_doc(doc)


async def _update_owned(collection: str, item_id: str, owner_id: str, updates: dict, label: str) -> dict:
    db = get_database()
    clean_updates = {k: v for k, v in updates.items() if v is not None}
    if not clean_updates:
        doc = await db[collection].find_one(
            {"_id": _to_object_id_or_str(item_id), "owner_id": owner_id}
        )
        if doc is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"{label} not found or does not belong to your account.",
            )
        return _serialize_doc(doc)

    clean_updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = await db[collection].update_one(
        {"_id": _to_object_id_or_str(item_id), "owner_id": owner_id},
        {"$set": clean_updates},
    )
    if res.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"{label} not found or does not belong to your account.",
        )
    doc = await db[collection].find_one(
        {"_id": _to_object_id_or_str(item_id), "owner_id": owner_id}
    )
    return _serialize_doc(doc)  # type: ignore[arg-type]


async def _delete_owned(collection: str, item_id: str, owner_id: str, label: str) -> dict:
    db = get_database()
    res = await db[collection].delete_one(
        {"_id": _to_object_id_or_str(item_id), "owner_id": owner_id}
    )
    if res.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"{label} not found or does not belong to your account.",
        )
    return {"deleted": item_id}


# ---------------------------------------------------------------------------
# Health Check
# ---------------------------------------------------------------------------

@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "AgriVision-AI",
        "mongodb_configured": is_mongodb_configured(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# ---------------------------------------------------------------------------
# Authentication Routes
# ---------------------------------------------------------------------------

@app.post("/api/auth/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
async def register_farmer(payload: UserRegister):
    db = get_database()
    email_norm = payload.email.strip().lower()

    existing = await db["users"].find_one({"email": email_norm})
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    now = datetime.now(timezone.utc).isoformat()
    user_doc = {
        "full_name": payload.full_name.strip(),
        "email": email_norm,
        "password_hash": hash_password(payload.password),
        "farm_name": payload.farm_name.strip(),
        "language": payload.language,
        "created_at": now,
    }
    res = await db["users"].insert_one(user_doc)
    user_doc["_id"] = res.inserted_id
    user_id = str(res.inserted_id)

    # Create starter farm and starter field scoped to this farmer
    farm_res = await db["farms"].insert_one(
        {
            "name": payload.farm_name.strip(),
            "location": "Primary Estate",
            "total_acres": 10.0,
            "owner_id": user_id,
            "created_at": now,
        }
    )
    await db["fields"].insert_one(
        {
            "farm_id": str(farm_res.inserted_id),
            "name": "Main Plot",
            "acreage": 5.0,
            "soil_type": "Alluvial Loam",
            "ph": 6.6,
            "owner_id": user_id,
            "created_at": now,
        }
    )

    token, _ = create_access_token(user_id=user_id, email=email_norm)
    return AuthTokenResponse(access_token=token, user=_user_public(user_doc))


@app.post("/api/auth/login", response_model=AuthTokenResponse)
async def login_farmer(payload: UserLogin):
    db = get_database()
    email_norm = payload.email.strip().lower()

    user_doc = await db["users"].find_one({"email": email_norm})
    if user_doc is None or not verify_password(payload.password, user_doc["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    user_id = str(user_doc["_id"])
    token, _ = create_access_token(user_id=user_id, email=email_norm)
    return AuthTokenResponse(access_token=token, user=_user_public(user_doc))


@app.post("/api/auth/logout")
async def logout_farmer(current_user: dict = Depends(get_current_user)):
    db = get_database()
    await db["revoked_tokens"].insert_one(
        {
            "jti": current_user["_token_jti"],
            "user_id": current_user["id"],
            "revoked_at": datetime.now(timezone.utc).isoformat(),
        }
    )
    return {"message": "Successfully logged out."}


@app.get("/api/auth/me", response_model=UserPublic)
async def get_my_profile(current_user: dict = Depends(get_current_user)):
    return _user_public(current_user)


@app.patch("/api/auth/preferences", response_model=UserPublic)
async def update_my_preferences(
    payload: UserPreferencesUpdate, current_user: dict = Depends(get_current_user)
):
    db = get_database()
    query_id = _to_object_id_or_str(current_user["id"])
    await db["users"].update_one({"_id": query_id}, {"$set": {"language": payload.language}})
    updated = await db["users"].find_one({"_id": query_id})
    return _user_public(updated)  # type: ignore[arg-type]


# ---------------------------------------------------------------------------
# Protected Farmer-Scoped Collection Routes
# ---------------------------------------------------------------------------

@app.get("/api/farms")
async def list_farms(current_user: dict = Depends(get_current_user)):
    return {"items": await _list_owned("farms", current_user["id"])}


@app.post("/api/farms", status_code=status.HTTP_201_CREATED)
async def create_farm(payload: FarmCreate, current_user: dict = Depends(get_current_user)):
    return await _create_owned("farms", current_user["id"], payload.model_dump())


@app.patch("/api/farms/{farm_id}")
async def update_farm(
    farm_id: str, payload: FarmUpdate, current_user: dict = Depends(get_current_user)
):
    return await _update_owned("farms", farm_id, current_user["id"], payload.model_dump(), "Farm")


@app.delete("/api/farms/{farm_id}")
async def delete_farm(farm_id: str, current_user: dict = Depends(get_current_user)):
    return await _delete_owned("farms", farm_id, current_user["id"], "Farm")


@app.get("/api/fields")
async def list_fields(current_user: dict = Depends(get_current_user)):
    return {"items": await _list_owned("fields", current_user["id"])}


@app.post("/api/fields", status_code=status.HTTP_201_CREATED)
async def create_field(payload: FieldCreate, current_user: dict = Depends(get_current_user)):
    await _assert_owned_parent("farms", payload.farm_id, current_user["id"], "Farm")
    return await _create_owned("fields", current_user["id"], payload.model_dump())


@app.patch("/api/fields/{field_id}")
async def update_field(
    field_id: str, payload: FieldUpdate, current_user: dict = Depends(get_current_user)
):
    return await _update_owned("fields", field_id, current_user["id"], payload.model_dump(), "Field")


@app.delete("/api/fields/{field_id}")
async def delete_field(field_id: str, current_user: dict = Depends(get_current_user)):
    return await _delete_owned("fields", field_id, current_user["id"], "Field")


@app.get("/api/crops")
async def list_crops(current_user: dict = Depends(get_current_user)):
    return {"items": await _list_owned("crops", current_user["id"])}


@app.post("/api/crops", status_code=status.HTTP_201_CREATED)
async def create_crop(payload: CropCreate, current_user: dict = Depends(get_current_user)):
    await _assert_owned_parent("fields", payload.field_id, current_user["id"], "Field")
    return await _create_owned("crops", current_user["id"], payload.model_dump())


@app.patch("/api/crops/{crop_id}")
async def update_crop(
    crop_id: str, payload: CropUpdate, current_user: dict = Depends(get_current_user)
):
    return await _update_owned("crops", crop_id, current_user["id"], payload.model_dump(), "Crop")


@app.delete("/api/crops/{crop_id}")
async def delete_crop(crop_id: str, current_user: dict = Depends(get_current_user)):
    return await _delete_owned("crops", crop_id, current_user["id"], "Crop")


@app.get("/api/disease-scans/model-status")
def get_disease_model_status():
    return disease_service.get_model_status_info()


@app.post("/predict")
async def predict_disease_public(file: UploadFile = File(...)):
    raw_bytes = await file.read()
    try:
        return disease_service.predict_leaf_disease(raw_bytes, file.content_type)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Disease prediction failed: {exc}",
        ) from exc


@app.post("/api/disease-scans/predict", status_code=status.HTTP_201_CREATED)
async def predict_and_save_disease_scan(
    file: UploadFile = File(...),
    crop_name: str = Form("Tomato"),
    field_name: str = Form("Primary Field"),
    current_user: dict = Depends(get_current_user),
):
    raw_bytes = await file.read()
    try:
        prediction = disease_service.predict_leaf_disease(raw_bytes, file.content_type)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc

    record = {
        "crop_name": crop_name.strip() or "Unknown",
        "field_name": field_name.strip() or "Primary Field",
        "image_filename": file.filename or "leaf.jpg",
        **prediction,
    }
    return await _create_owned("disease_scans", current_user["id"], record)


@app.get("/api/disease-scans")
async def list_disease_scans(current_user: dict = Depends(get_current_user)):
    return {"items": await _list_owned("disease_scans", current_user["id"])}


@app.post("/api/disease-scans", status_code=status.HTTP_201_CREATED)
async def create_disease_scan(
    payload: DiseaseScanCreate, current_user: dict = Depends(get_current_user)
):
    await _assert_owned_parent("fields", payload.field_id, current_user["id"], "Field")
    return await _create_owned("disease_scans", current_user["id"], payload.model_dump())


@app.get("/api/activities")
async def list_activities(current_user: dict = Depends(get_current_user)):
    return {"items": await _list_owned("activities", current_user["id"])}


@app.post("/api/activities", status_code=status.HTTP_201_CREATED)
async def create_activity(
    payload: ActivityCreate, current_user: dict = Depends(get_current_user)
):
    await _assert_owned_parent("fields", payload.field_id, current_user["id"], "Field")
    if payload.crop_id:
        await _assert_owned_parent("crops", payload.crop_id, current_user["id"], "Crop")
    return await _create_owned("activities", current_user["id"], payload.model_dump())


@app.delete("/api/activities/{activity_id}")
async def delete_activity(activity_id: str, current_user: dict = Depends(get_current_user)):
    return await _delete_owned("activities", activity_id, current_user["id"], "Activity")


@app.get("/api/expenses")
async def list_expenses(current_user: dict = Depends(get_current_user)):
    return {"items": await _list_owned("expenses", current_user["id"])}


@app.post("/api/expenses", status_code=status.HTTP_201_CREATED)
async def create_expense(payload: ExpenseCreate, current_user: dict = Depends(get_current_user)):
    data = payload.model_dump()
    data["crop_name"] = data["crop_name"].strip()
    data["amount"] = round(float(data["amount"]), 2)
    return await _create_owned("expenses", current_user["id"], data)


@app.delete("/api/expenses/{expense_id}")
async def delete_expense(expense_id: str, current_user: dict = Depends(get_current_user)):
    return await _delete_owned("expenses", expense_id, current_user["id"], "Expense")


@app.get("/api/sales")
async def list_sales(current_user: dict = Depends(get_current_user)):
    return {"items": await _list_owned("sales", current_user["id"])}


@app.post("/api/sales", status_code=status.HTTP_201_CREATED)
async def create_sale(payload: SaleCreate, current_user: dict = Depends(get_current_user)):
    if payload.sold_qty_kg > payload.harvested_qty_kg:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sold quantity cannot exceed harvested quantity.",
        )
    data = payload.model_dump()
    data["crop_name"] = data["crop_name"].strip()
    data["total_revenue"] = round(payload.sold_qty_kg * payload.price_per_kg, 2)
    return await _create_owned("sales", current_user["id"], data)


@app.delete("/api/sales/{sale_id}")
async def delete_sale(sale_id: str, current_user: dict = Depends(get_current_user)):
    return await _delete_owned("sales", sale_id, current_user["id"], "Sale")


@app.get("/api/finance/summary")
async def get_finance_summary(
    crop: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    current_user: dict = Depends(get_current_user),
):
    all_expenses = await _list_owned("expenses", current_user["id"])
    all_sales = await _list_owned("sales", current_user["id"])

    crop_norm = crop.strip().lower() if crop and crop.strip() and crop.strip().lower() != "all" else None

    def _matches(rec: dict) -> bool:
        if crop_norm and rec.get("crop_name", "").strip().lower() != crop_norm:
            return False
        rec_date = rec.get("date", "")
        if start_date and rec_date < start_date:
            return False
        if end_date and rec_date > end_date:
            return False
        return True

    expenses = [e for e in all_expenses if _matches(e)]
    sales = [s for s in all_sales if _matches(s)]

    total_expenses = round(sum(float(e.get("amount", 0.0)) for e in expenses), 2)
    total_revenue = round(
        sum(float(s.get("total_revenue", s.get("amount", 0.0))) for s in sales), 2
    )
    net_profit = round(total_revenue - total_expenses, 2)
    roi_pct = round((net_profit / total_expenses) * 100, 2) if total_expenses > 0 else None

    category_totals: dict[str, float] = {}
    crop_stats: dict[str, dict] = {}

    for e in expenses:
        cat = e.get("category", "other")
        amt = float(e.get("amount", 0.0))
        category_totals[cat] = round(category_totals.get(cat, 0.0) + amt, 2)

        c_name = e.get("crop_name", "General Farm")
        if c_name not in crop_stats:
            crop_stats[c_name] = {
                "crop": c_name,
                "expenses": 0.0,
                "revenue": 0.0,
                "harvested_qty_kg": 0.0,
                "sold_qty_kg": 0.0,
            }
        crop_stats[c_name]["expenses"] = round(crop_stats[c_name]["expenses"] + amt, 2)

    for s in sales:
        c_name = s.get("crop_name", "General Farm")
        rev = float(s.get("total_revenue", s.get("amount", 0.0)))
        if c_name not in crop_stats:
            crop_stats[c_name] = {
                "crop": c_name,
                "expenses": 0.0,
                "revenue": 0.0,
                "harvested_qty_kg": 0.0,
                "sold_qty_kg": 0.0,
            }
        crop_stats[c_name]["revenue"] = round(crop_stats[c_name]["revenue"] + rev, 2)
        crop_stats[c_name]["harvested_qty_kg"] = round(
            crop_stats[c_name]["harvested_qty_kg"] + float(s.get("harvested_qty_kg", 0.0)), 2
        )
        crop_stats[c_name]["sold_qty_kg"] = round(
            crop_stats[c_name]["sold_qty_kg"] + float(s.get("sold_qty_kg", 0.0)), 2
        )

    crop_wise = []
    for item in crop_stats.values():
        profit = round(item["revenue"] - item["expenses"], 2)
        c_roi = round((profit / item["expenses"]) * 100, 2) if item["expenses"] > 0 else None
        crop_wise.append({**item, "profit_loss": profit, "roi_pct": c_roi})
    crop_wise.sort(key=lambda x: x["profit_loss"], reverse=True)

    available_crops = sorted(
        {e.get("crop_name", "General Farm") for e in all_expenses}
        | {s.get("crop_name", "General Farm") for s in all_sales}
    )

    return {
        "total_revenue": total_revenue,
        "total_expenses": total_expenses,
        "net_profit": net_profit,
        "roi_pct": roi_pct,
        "by_category": [{"category": k, "amount": v} for k, v in category_totals.items()],
        "crop_wise": crop_wise,
        "expenses": expenses,
        "sales": sales,
        "available_crops": available_crops,
    }


# ---------------------------------------------------------------------------
# Weather Monitoring (OpenWeather API)
# ---------------------------------------------------------------------------

@app.get("/api/weather")
async def get_farm_weather(location: str = "Pune,IN"):
    try:
        return await weather_service.fetch_weather_for_location(location)
    except weather_service.WeatherServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


# ---------------------------------------------------------------------------
# Crop Recommendation (Scikit-learn RandomForest)
# ---------------------------------------------------------------------------

@app.post("/api/crop-recommendation/predict")
def predict_recommended_crops(payload: CropRecommendationRequest):
    try:
        return crop_service.recommend_crops(
            nitrogen=payload.nitrogen,
            phosphorus=payload.phosphorus,
            potassium=payload.potassium,
            temperature=payload.temperature,
            humidity=payload.humidity,
            ph=payload.ph,
            rainfall=payload.rainfall,
            season=payload.season,
            water_availability=payload.water_availability,
            region=payload.region,
            area_acres=payload.area_acres,
        )
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
