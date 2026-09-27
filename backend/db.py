"""
db.py
-----
Central place for the MongoDB connection + a few small helpers.

Why this file exists:
- Every other module (auth, routes, analysis...) needs the same database handle.
  Instead of creating a new connection everywhere, we create ONE here and import it.
- We also keep tiny helpers here: an ObjectId -> str converter for Pydantic and a
  sequential counter used to build human friendly Finding IDs like FND-2026-000123.
"""

import os
from datetime import datetime, timezone
from typing import Annotated, Any

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BeforeValidator

# --- Connection -------------------------------------------------------------
# MONGO_URL and DB_NAME come ONLY from environment variables (never hard-coded).
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]


# --- Pydantic ObjectId helper ----------------------------------------------
# MongoDB stores an internal "_id" of type ObjectId which is NOT JSON serialisable.
# This annotated type automatically turns any ObjectId into a plain string so our
# API responses are always valid JSON.
def _coerce_objectid(v: Any) -> str:
    if isinstance(v, ObjectId):
        return str(v)
    return v


PyObjectId = Annotated[str, BeforeValidator(_coerce_objectid)]


def now_iso() -> str:
    """Current UTC time as an ISO string (we store timestamps as strings in Mongo)."""
    return datetime.now(timezone.utc).isoformat()


def clean(doc: dict) -> dict:
    """Turn a raw Mongo document into a JSON-safe dict (rename _id -> id)."""
    if not doc:
        return doc
    doc = dict(doc)
    if "_id" in doc:
        doc["id"] = str(doc.pop("_id"))
    return doc


async def next_finding_id() -> str:
    """
    Produce the next human friendly finding id, e.g. FND-2026-000001.
    Uses an atomic counter document so two requests never get the same number.
    """
    year = datetime.now(timezone.utc).year
    counter = await db.counters.find_one_and_update(
        {"_id": f"finding_{year}"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True,
    )
    seq = counter["seq"]
    return f"FND-{year}-{seq:06d}"


async def ensure_indexes():
    """Create the indexes we rely on. Safe to run on every startup."""
    await db.users.create_index("email", unique=True)
    await db.findings.create_index([("user_id", 1), ("created_at", -1)])
    await db.findings.create_index("finding_id")
    await db.chat_sessions.create_index([("user_id", 1), ("updated_at", -1)])
    await db.audit_logs.create_index([("user_id", 1), ("created_at", -1)])
