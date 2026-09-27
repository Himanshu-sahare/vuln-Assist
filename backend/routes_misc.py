"""
routes_misc.py
--------------
Smaller endpoint groups that don't warrant their own file:
- Knowledge Base browsing (public vulnerability records)
- User settings, data export and account/data deletion (privacy controls)
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from auth import get_current_user
from db import db, now_iso
from knowledge_base import KNOWLEDGE_BASE, public_entry

router = APIRouter(tags=["misc"])


# --- Knowledge Base ---------------------------------------------------------
@router.get("/kb")
async def list_kb():
    return [public_entry(e) for e in KNOWLEDGE_BASE]


@router.get("/kb/{entry_id}")
async def get_kb(entry_id: str):
    entry = next((e for e in KNOWLEDGE_BASE if e["id"] == entry_id), None)
    return public_entry(entry) if entry else {}


# --- Settings & privacy -----------------------------------------------------
class SettingsUpdate(BaseModel):
    author_name: str | None = None
    contact_email: str | None = None
    retention_days: int | None = None
    private_mode: bool | None = None


@router.get("/settings")
async def get_settings(user: dict = Depends(get_current_user)):
    return user.get("settings", {})


@router.put("/settings")
async def update_settings(body: SettingsUpdate, user: dict = Depends(get_current_user)):
    updates = {f"settings.{k}": v for k, v in body.model_dump(exclude_none=True).items()}
    if updates:
        await db.users.update_one({"_id": user["_id"]}, {"$set": updates})
    fresh = await db.users.find_one({"_id": user["_id"]})
    return fresh.get("settings", {})


@router.get("/account/export")
async def export_data(user: dict = Depends(get_current_user)):
    """Let a user download everything we store about them (GDPR-style export)."""
    findings = await db.findings.find({"user_id": str(user["_id"])}, {"_id": 0}).to_list(1000)
    return {
        "account": {"name": user.get("name"), "email": user.get("email"), "created_at": user.get("created_at")},
        "settings": user.get("settings", {}),
        "findings": findings,
        "exported_at": now_iso(),
    }


@router.delete("/account/findings")
async def delete_all_findings(user: dict = Depends(get_current_user)):
    result = await db.findings.delete_many({"user_id": str(user["_id"])})
    await db.chat_sessions.delete_many({"user_id": str(user["_id"])})
    return {"deleted_findings": result.deleted_count}


@router.delete("/account")
async def delete_account(user: dict = Depends(get_current_user)):
    await db.findings.delete_many({"user_id": str(user["_id"])})
    await db.chat_sessions.delete_many({"user_id": str(user["_id"])})
    await db.users.delete_one({"_id": user["_id"]})
    return {"deleted": True}
