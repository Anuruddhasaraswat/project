from __future__ import annotations

import asyncio
import logging

import certifi
from fastapi import HTTPException, status
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
import config

logger = logging.getLogger(__name__)

_client: AsyncIOMotorClient | None = None
_db: AsyncIOMotorDatabase | None = None

REQUIRED_COLLECTIONS = (
    "users",
    "farms",
    "fields",
    "crops",
    "disease_scans",
    "activities",
    "expenses",
    "sales",
)


def is_mongodb_configured() -> bool:
    uri = config.MONGODB_URI.strip()
    if not uri:
        return False
    if "USER:PASSWORD@cluster0.example" in uri or "<username>" in uri or "<db_password>" in uri:
        return False
    return True


async def connect_to_mongo() -> None:
    global _client, _db
    if not is_mongodb_configured():
        _client = None
        _db = None
        return

    client_kwargs: dict = {"serverSelectionTimeoutMS": 15000}
    if "mongodb+srv://" in config.MONGODB_URI or "tls=true" in config.MONGODB_URI.lower():
        client_kwargs["tlsCAFile"] = certifi.where()

    _client = AsyncIOMotorClient(config.MONGODB_URI, **client_kwargs)
    _db = _client[config.MONGODB_DB_NAME]

    # Ensure collections and indexes exist in parallel without crashing startup on transient Atlas timeouts
    try:
        existing = await _db.list_collection_names()
        missing = [name for name in REQUIRED_COLLECTIONS if name not in existing]
        if missing:
            await asyncio.gather(*(_db.create_collection(name) for name in missing))

        index_tasks = [
            _db["users"].create_index("email", unique=True),
            _db["revoked_tokens"].create_index("jti", unique=True),
            *(
                _db[col].create_index("owner_id")
                for col in REQUIRED_COLLECTIONS
                if col != "users"
            ),
        ]
        await asyncio.gather(*index_tasks)
    except Exception as exc:
        logger.warning("MongoDB startup index check skipped due to transient error: %s", exc)


async def close_mongo_connection() -> None:
    global _client, _db
    if _client is not None:
        _client.close()
    _client = None
    _db = None


def get_database() -> AsyncIOMotorDatabase:
    if _db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MongoDB Atlas is not configured. Set MONGODB_URI in backend/.env.",
        )
    return _db


def set_database_for_testing(db: AsyncIOMotorDatabase | None) -> None:
    """Allows automated tests to inject an in-memory database."""
    global _db
    _db = db
