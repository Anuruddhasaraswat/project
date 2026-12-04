from __future__ import annotations

import asyncio
import time
from collections import defaultdict
from typing import Any

import httpx

import config

OPENWEATHER_BASE = "https://api.openweathermap.org/data/2.5"
_WEATHER_CACHE_TTL_SEC = 300.0
_weather_cache: dict[str, tuple[float, dict[str, Any]]] = {}


class WeatherServiceError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def is_openweather_configured() -> bool:
    key = config.OPENWEATHER_API_KEY.strip()
    return bool(key) and "replace-with-your" not in key


def evaluate_alerts_and_disease_risk(
    temp_c: float,
    humidity_pct: float,
    rain_mm: float,
    wind_kmh: float,
) -> dict[str, Any]:
    """
    Rule-based weather alerts and foliar disease risk estimation.
    Documented thresholds:
    - Fungal Disease Risk (Blight / Mildew): Humidity >= 80% and Temp 18-28°C (High),
      or Humidity >= 70% with rainfall > 2 mm (Moderate).
    - Waterlogging / Root Rot Alert: Rainfall >= 15 mm in current/near-term window.
    - Heat & Moisture Stress Alert: Temp >= 35°C or (Temp >= 32°C and Humidity < 35%).
    - Spray Drift Advisory: Wind speed >= 20 km/h.
    """
    alerts: list[dict[str, str]] = []

    if temp_c >= 35.0 or (temp_c >= 32.0 and humidity_pct < 35.0):
        alerts.append(
            {
                "severity": "high",
                "en": f"Heat stress alert ({temp_c:.1f}°C): schedule drip irrigation during early morning or evening.",
                "hi": f"लू और गर्मी की चेतावनी ({temp_c:.1f}°C): सुबह जल्दी या शाम को सिंचाई करें।",
            }
        )

    if rain_mm >= 15.0:
        alerts.append(
            {
                "severity": "high",
                "en": f"Heavy rainfall alert ({rain_mm:.1f} mm): pause irrigation and check field drainage channels.",
                "hi": f"भारी वर्षा की चेतावनी ({rain_mm:.1f} मिमी): सिंचाई रोकें और खेत की जल निकासी जांचें।",
            }
        )
    elif rain_mm > 0.0:
        alerts.append(
            {
                "severity": "moderate",
                "en": f"Light rainfall ({rain_mm:.1f} mm): delay foliar sprays until leaves dry.",
                "hi": f"हल्की बारिश ({rain_mm:.1f} मिमी): पत्तियां सूखने तक छिड़काव टालें।",
            }
        )

    if wind_kmh >= 20.0:
        alerts.append(
            {
                "severity": "moderate",
                "en": f"High wind ({wind_kmh:.1f} km/h): avoid pesticide or foliar nutrient spraying to prevent drift.",
                "hi": f"तेज हवा ({wind_kmh:.1f} किमी/घंटा): दवा का छिड़काव न करें।",
            }
        )

    # Disease risk estimation rules
    if humidity_pct >= 80.0 and 18.0 <= temp_c <= 28.0:
        disease_risk = {
            "level": "High",
            "en": "High fungal blight & powdery mildew risk (Humidity ≥ 80% with 18–28°C).",
            "hi": "फफूंद और झुलसा रोग का उच्च जोखिम (नमी ≥ 80% और तापमान 18–28°C)।",
        }
        alerts.append(
            {
                "severity": "high",
                "en": "Scout lower leaves for early blight or mildew; improve canopy airflow.",
                "hi": "निचली पत्तियों पर झुलसा या फफूंद के लक्षणों की जांच करें।",
            }
        )
    elif (humidity_pct >= 70.0 and rain_mm > 2.0) or humidity_pct >= 75.0:
        disease_risk = {
            "level": "Moderate",
            "en": "Moderate fungal risk due to elevated humidity; avoid overhead irrigation.",
            "hi": "बढ़ी हुई नमी के कारण मध्यम रोग जोखिम; ऊपर से सिंचाई से बचें।",
        }
    else:
        disease_risk = {
            "level": "Low",
            "en": "Low foliar fungal disease risk under current temperature and humidity.",
            "hi": "वर्तमान तापमान और नमी में पत्तियों के रोग का कम जोखिम है।",
        }

    if not alerts:
        alerts.append(
            {
                "severity": "low",
                "en": "Favorable field conditions for routine scouting and scheduled operations.",
                "hi": "नियमित खेत निरीक्षण और कृषि कार्यों के लिए मौसम अनुकूल है।",
            }
        )

    return {
        "alerts": alerts,
        "disease_risk": disease_risk,
        "rules_documented": [
            "High Fungal Risk: Relative humidity ≥ 80% AND temperature between 18°C and 28°C.",
            "Moderate Fungal Risk: Relative humidity ≥ 75% OR (humidity ≥ 70% with rainfall > 2 mm).",
            "Heavy Rain / Waterlogging Alert: Rainfall ≥ 15 mm.",
            "Heat Stress Alert: Temperature ≥ 35°C OR (≥ 32°C with humidity < 35%).",
            "Spray Drift Advisory: Wind speed ≥ 20 km/h.",
        ],
    }


def _summarize_forecast(forecast_json: dict[str, Any]) -> list[dict[str, Any]]:
    buckets: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for item in forecast_json.get("list", []):
        dt_txt = item.get("dt_txt", "")
        day_key = dt_txt.split(" ")[0] if dt_txt else "Unknown"
        buckets[day_key].append(item)

    daily: list[dict[str, Any]] = []
    for day_key in sorted(buckets.keys())[:5]:
        entries = buckets[day_key]
        temps = [e["main"]["temp"] for e in entries if "main" in e and "temp" in e["main"]]
        hums = [e["main"]["humidity"] for e in entries if "main" in e and "humidity" in e["main"]]
        rain = sum(float(e.get("rain", {}).get("3h", 0.0)) for e in entries)
        cond = entries[len(entries) // 2].get("weather", [{}])[0].get("main", "Clear")
        daily.append(
            {
                "date": day_key,
                "high_c": round(max(temps), 1) if temps else 0.0,
                "low_c": round(min(temps), 1) if temps else 0.0,
                "humidity_pct": round(sum(hums) / len(hums), 0) if hums else 0,
                "rain_mm": round(rain, 1),
                "condition": cond,
            }
        )
    return daily


async def fetch_weather_for_location(location: str) -> dict[str, Any]:
    loc = location.strip()
    if len(loc) < 2:
        raise WeatherServiceError(400, "Please enter a valid farm location or city name.")
    if not is_openweather_configured():
        raise WeatherServiceError(
            503,
            "OpenWeather API key is not configured. Set OPENWEATHER_API_KEY in backend/.env.",
        )

    cache_key = loc.lower()
    now = time.monotonic()
    cached = _weather_cache.get(cache_key)
    if cached is not None and (now - cached[0]) < _WEATHER_CACHE_TTL_SEC:
        return cached[1]

    params = {"q": loc, "appid": config.OPENWEATHER_API_KEY.strip(), "units": "metric"}
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            curr_res, fore_res = await asyncio.gather(
                client.get(f"{OPENWEATHER_BASE}/weather", params=params),
                client.get(f"{OPENWEATHER_BASE}/forecast", params=params),
            )
    except httpx.TimeoutException as exc:
        raise WeatherServiceError(504, "OpenWeather API timed out. Please try again.") from exc
    except httpx.RequestError as exc:
        raise WeatherServiceError(502, f"Unable to reach OpenWeather API: {exc}") from exc

    if curr_res.status_code == 404:
        raise WeatherServiceError(404, f"Location '{loc}' not found in OpenWeather.")
    if curr_res.status_code == 401:
        raise WeatherServiceError(502, "OpenWeather API rejected the configured API key.")
    if curr_res.status_code >= 400:
        raise WeatherServiceError(502, f"OpenWeather API error ({curr_res.status_code}).")

    curr = curr_res.json()
    fore = fore_res.json() if fore_res.status_code == 200 else {"list": []}

    main_block = curr.get("main", {})
    temp_c = float(main_block.get("temp", 0.0))
    humidity_pct = float(main_block.get("humidity", 0.0))
    rain_mm = float(curr.get("rain", {}).get("1h", curr.get("rain", {}).get("3h", 0.0)))
    wind_kmh = round(float(curr.get("wind", {}).get("speed", 0.0)) * 3.6, 1)
    condition = curr.get("weather", [{}])[0].get("description", "Clear").title()

    daily_forecast = _summarize_forecast(fore)
    forecast_rain = max([rain_mm] + [d["rain_mm"] for d in daily_forecast[:1]])
    analysis = evaluate_alerts_and_disease_risk(temp_c, humidity_pct, forecast_rain, wind_kmh)

    payload = {
        "location": f"{curr.get('name', loc)}, {curr.get('sys', {}).get('country', '')}".strip(", "),
        "current": {
            "temp_c": round(temp_c, 1),
            "humidity_pct": round(humidity_pct, 0),
            "rain_mm": round(rain_mm, 1),
            "wind_kmh": wind_kmh,
            "condition": condition,
        },
        "forecast": daily_forecast,
        **analysis,
    }
    _weather_cache[cache_key] = (time.monotonic(), payload)
    return payload
