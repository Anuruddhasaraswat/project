from __future__ import annotations

import uuid
from fastapi.testclient import TestClient

import database
from main import app


class _InsertResult:
    def __init__(self, inserted_id):
        self.inserted_id = inserted_id


class _DeleteResult:
    def __init__(self, deleted_count: int):
        self.deleted_count = deleted_count


class _UpdateResult:
    def __init__(self, matched_count: int):
        self.matched_count = matched_count


class _InMemoryCursor:
    def __init__(self, docs: list[dict]):
        self._docs = list(docs)

    def sort(self, key: str, direction: int):
        self._docs.sort(key=lambda d: d.get(key, ""), reverse=(direction < 0))
        return self

    async def to_list(self, length: int = 100):
        return self._docs[:length]


class _InMemoryCollection:
    def __init__(self):
        self.docs: list[dict] = []

    async def find_one(self, query: dict):
        for doc in self.docs:
            if all(doc.get(k) == v for k, v in query.items()):
                return dict(doc)
        return None

    def find(self, query: dict):
        matched = [dict(d) for d in self.docs if all(d.get(k) == v for k, v in query.items())]
        return _InMemoryCursor(matched)

    async def insert_one(self, doc: dict):
        copy = dict(doc)
        if "_id" not in copy:
            copy["_id"] = uuid.uuid4().hex
        self.docs.append(copy)
        return _InsertResult(copy["_id"])

    async def update_one(self, query: dict, update: dict):
        for doc in self.docs:
            if all(doc.get(k) == v for k, v in query.items()):
                doc.update(update.get("$set", {}))
                return _UpdateResult(1)
        return _UpdateResult(0)

    async def delete_one(self, query: dict):
        for idx, doc in enumerate(self.docs):
            if all(doc.get(k) == v for k, v in query.items()):
                self.docs.pop(idx)
                return _DeleteResult(1)
        return _DeleteResult(0)


class _InMemoryDB:
    def __init__(self):
        self._cols: dict[str, _InMemoryCollection] = {}

    def __getitem__(self, name: str) -> _InMemoryCollection:
        if name not in self._cols:
            self._cols[name] = _InMemoryCollection()
        return self._cols[name]


def run_tests() -> None:
    import config

    config.MONGODB_URI = ""
    config.OPENWEATHER_API_KEY = ""
    db = _InMemoryDB()

    with TestClient(app) as client:
        database.set_database_for_testing(db)  # type: ignore[arg-type]
        # 1. Protected routes reject unauthenticated requests
        for route in ("/api/auth/me", "/api/farms", "/api/fields", "/api/expenses", "/api/sales"):
            res = client.get(route)
            assert res.status_code == 401, f"Expected 401 for {route}, got {res.status_code}"

        # 2. Register Farmer 1
        reg1 = client.post(
            "/api/auth/register",
            json={
                "full_name": "Aarav Patel",
                "email": "aarav@farm.in",
                "password": "StrongPassword123",
                "farm_name": "Solstice Valley",
                "language": "en",
            },
        )
        assert reg1.status_code == 201, reg1.text
        data1 = reg1.json()
        assert "password_hash" not in data1["user"]
        token1 = data1["access_token"]
        headers1 = {"Authorization": f"Bearer {token1}"}

        # Duplicate registration rejected
        dup = client.post(
            "/api/auth/register",
            json={
                "full_name": "Aarav Clone",
                "email": "aarav@farm.in",
                "password": "StrongPassword123",
                "farm_name": "Other Farm",
            },
        )
        assert dup.status_code == 409

        # 3. Login Farmer 1 (wrong password fails, valid password succeeds)
        bad_login = client.post(
            "/api/auth/login",
            json={"email": "aarav@farm.in", "password": "WrongPassword"},
        )
        assert bad_login.status_code == 401

        good_login = client.post(
            "/api/auth/login",
            json={"email": "aarav@farm.in", "password": "StrongPassword123"},
        )
        assert good_login.status_code == 200
        token1_fresh = good_login.json()["access_token"]
        headers1 = {"Authorization": f"Bearer {token1_fresh}"}

        # 4. Farmer 1 accesses /api/auth/me and creates records across collections
        me1 = client.get("/api/auth/me", headers=headers1)
        assert me1.status_code == 200
        assert me1.json()["email"] == "aarav@farm.in"

        pref_res = client.patch("/api/auth/preferences", headers=headers1, json={"language": "hi"})
        assert pref_res.status_code == 200
        assert pref_res.json()["language"] == "hi"

        farms1 = client.get("/api/farms", headers=headers1).json()["items"]
        assert len(farms1) == 1
        farm1_id = farms1[0]["id"]

        starter_fields = client.get("/api/fields", headers=headers1).json()["items"]
        assert len(starter_fields) == 1
        assert starter_fields[0]["ph"] == 6.6

        field1 = client.post(
            "/api/fields",
            headers=headers1,
            json={"farm_id": farm1_id, "name": "North Terrace", "acreage": 12.5, "soil_type": "Loam", "ph": 6.6},
        )
        assert field1.status_code == 201
        field1_id = field1.json()["id"]

        # Edit farm & field
        assert (
            client.patch(
                f"/api/farms/{farm1_id}",
                headers=headers1,
                json={"name": "Solstice Valley Updated"},
            ).status_code
            == 200
        )
        assert (
            client.patch(
                f"/api/fields/{field1_id}",
                headers=headers1,
                json={"ph": 6.8},
            ).status_code
            == 200
        )

        crop_create = client.post(
            "/api/crops",
            headers=headers1,
            json={
                "field_id": field1_id,
                "name": "Wheat",
                "variety": "HD-2967",
                "planting_date": "2026-11-01",
                "expected_harvest_date": "2027-04-15",
            },
        )
        assert crop_create.status_code == 201
        crop1_id = crop_create.json()["id"]

        assert (
            client.patch(
                f"/api/crops/{crop1_id}",
                headers=headers1,
                json={"actual_harvest_date": "2027-04-12", "status": "harvested"},
            ).status_code
            == 200
        )

        assert client.post(
            "/api/disease-scans",
            headers=headers1,
            json={"field_id": field1_id, "crop_name": "Wheat", "image_filename": "leaf1.jpg"},
        ).status_code == 201

        act_res = client.post(
            "/api/activities",
            headers=headers1,
            json={
                "field_id": field1_id,
                "crop_id": crop1_id,
                "activity_type": "Irrigation",
                "date": "2026-11-28",
                "quantity_or_dose": "45 min drip",
                "notes": "Morning drip cycle",
                "image_name": "drip.png",
                "image_data": "data:image/png;base64,AAAA",
            },
        )
        assert act_res.status_code == 201
        act1_id = act_res.json()["id"]
        assert client.delete(f"/api/activities/{act1_id}", headers=headers1).status_code == 200

        exp_res = client.post(
            "/api/expenses",
            headers=headers1,
            json={
                "crop_name": "Wheat",
                "category": "fertilizer",
                "amount": 500.0,
                "date": "2026-11-20",
                "description": "Organic compost",
            },
        )
        assert exp_res.status_code == 201
        exp_id = exp_res.json()["id"]

        # Sold > Harvested rejected
        bad_sale = client.post(
            "/api/sales",
            headers=headers1,
            json={
                "crop_name": "Wheat",
                "harvested_qty_kg": 100.0,
                "sold_qty_kg": 150.0,
                "price_per_kg": 25.0,
                "date": "2026-11-25",
            },
        )
        assert bad_sale.status_code == 400

        sale_res = client.post(
            "/api/sales",
            headers=headers1,
            json={
                "crop_name": "Wheat",
                "harvested_qty_kg": 600.0,
                "sold_qty_kg": 500.0,
                "price_per_kg": 20.0,
                "date": "2026-11-25",
            },
        )
        assert sale_res.status_code == 201
        assert sale_res.json()["total_revenue"] == 10000.0

        fin = client.get("/api/finance/summary?crop=Wheat", headers=headers1)
        assert fin.status_code == 200
        fin_data = fin.json()
        assert fin_data["total_revenue"] == 10000.0
        assert fin_data["total_expenses"] == 500.0
        assert fin_data["net_profit"] == 9500.0
        assert fin_data["roi_pct"] == 1900.0

        assert client.delete(f"/api/expenses/{exp_id}", headers=headers1).status_code == 200

        # 5. Register Farmer 2 and verify strict data isolation
        reg2 = client.post(
            "/api/auth/register",
            json={
                "full_name": "Meera Nair",
                "email": "meera@farm.in",
                "password": "AnotherPassword99",
                "farm_name": "Riverbend Organics",
            },
        )
        assert reg2.status_code == 201
        headers2 = {"Authorization": f"Bearer {reg2.json()['access_token']}"}

        fields2 = client.get("/api/fields", headers=headers2).json()["items"]
        assert len(fields2) == 1
        assert fields2[0]["id"] != field1_id
        assert len(client.get("/api/crops", headers=headers2).json()["items"]) == 0
        assert len(client.get("/api/expenses", headers=headers2).json()["items"]) == 0
        assert len(client.get("/api/sales", headers=headers2).json()["items"]) == 0

        # Farmer 2 cannot create a field under Farmer 1's farm or delete Farmer 1's farm
        cross_create = client.post(
            "/api/fields",
            headers=headers2,
            json={"farm_id": farm1_id, "name": "Hijack", "acreage": 5.0, "soil_type": "Clay", "ph": 6.5},
        )
        assert cross_create.status_code == 404

        cross_delete = client.delete(f"/api/farms/{farm1_id}", headers=headers2)
        assert cross_delete.status_code == 404

        # 6. Disease scan endpoints (HF model status, unsupported image 400, /predict & /api/disease-scans/predict)
        status_res = client.get("/api/disease-scans/model-status")
        assert status_res.status_code == 200
        status_json = status_res.json()
        assert status_json["input_shape"] == [None, 224, 224, 3]

        bad_file = client.post(
            "/predict",
            files={"file": ("notes.txt", b"not an image", "text/plain")},
        )
        assert bad_file.status_code == 400

        bad_auth_file = client.post(
            "/api/disease-scans/predict",
            headers=headers1,
            files={"file": ("notes.txt", b"not an image", "text/plain")},
            data={"crop_name": "Tomato", "field_name": "North Terrace"},
        )
        assert bad_auth_file.status_code == 400

        import io
        from PIL import Image

        buf = io.BytesIO()
        Image.new("RGB", (224, 224), color=(40, 140, 60)).save(buf, format="JPEG")
        pred_res = client.post(
            "/predict",
            files={"file": ("leaf.jpg", buf.getvalue(), "image/jpeg")},
        )
        if status_json["model_trained"]:
            assert status_json["num_classes"] == 38
            assert status_json["output_shape"] == [None, 38]
            assert pred_res.status_code == 200
            pred_json = pred_res.json()
            assert "crop" in pred_json and "disease" in pred_json
            assert 0.0 <= pred_json["confidence"] <= 100.0
            assert len(pred_json["top_predictions"]) == 3
            assert "disclaimer" in pred_json
        else:
            assert pred_res.status_code == 503

        # 7. Crop recommendation live RandomForest endpoint (with season, water, area)
        crop_res = client.post(
            "/api/crop-recommendation/predict",
            json={
                "nitrogen": 90,
                "phosphorus": 42,
                "potassium": 43,
                "temperature": 21.0,
                "humidity": 82.0,
                "ph": 6.5,
                "rainfall": 203.0,
                "season": "Kharif",
                "water_availability": "High",
                "region": "Indo-Gangetic Plains",
                "area_acres": 2.0,
            },
        )
        assert crop_res.status_code == 200, crop_res.text
        crop_data = crop_res.json()
        assert crop_data["recommended_crop"].lower() == "rice"
        assert crop_data["recommendations"][0]["risk_level"] == "Low"
        assert crop_data["recommendations"][0]["estimates"]["is_estimate"] is True

        # Low water on Rice triggers higher risk
        dry_res = client.post(
            "/api/crop-recommendation/predict",
            json={
                "nitrogen": 90,
                "phosphorus": 42,
                "potassium": 43,
                "temperature": 21.0,
                "humidity": 82.0,
                "ph": 6.5,
                "rainfall": 203.0,
                "season": "Rabi",
                "water_availability": "Low",
            },
        )
        assert dry_res.status_code == 200
        rice_dry = next(r for r in dry_res.json()["recommendations"] if r["crop"] == "Rice")
        assert rice_dry["risk_level"] == "High"

        # 8. Weather endpoint error handling & bilingual disease risk rules
        import weather_service

        bad_loc = client.get("/api/weather?location= ")
        assert bad_loc.status_code == 400

        no_key = client.get("/api/weather?location=Pune,IN")
        assert no_key.status_code == 503

        risk_eval = weather_service.evaluate_alerts_and_disease_risk(
            temp_c=23.0, humidity_pct=86.0, rain_mm=18.0, wind_kmh=24.0
        )
        assert risk_eval["disease_risk"]["level"] == "High"
        assert any("हिन्दी" in a["hi"] or "चेतावनी" in a["hi"] for a in risk_eval["alerts"])

        # 9. Logout invalidates Farmer 1's token
        logout_res = client.post("/api/auth/logout", headers=headers1)
        assert logout_res.status_code == 200

        after_logout = client.get("/api/auth/me", headers=headers1)
        assert after_logout.status_code == 401

    print("ALL AUTH, PROTECTED ROUTES, AND ISOLATION TESTS PASSED")


if __name__ == "__main__":
    run_tests()
