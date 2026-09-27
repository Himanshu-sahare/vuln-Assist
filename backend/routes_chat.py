"""
routes_chat.py
--------------
The AI Security Assistant: a cybersecurity research COMPANION (not an autonomous
pentest agent). Chats are stored per user. If a chat is opened from inside a
finding, we feed that finding's analysis to the model as context so answers are
specific ("what evidence am I missing here?").
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ai_provider import AIProvider
from auth import get_current_user
from db import db, now_iso

router = APIRouter(prefix="/chat", tags=["chat"])

ASSISTANT_SYSTEM = (
    "You are a friendly, knowledgeable cybersecurity research assistant helping with "
    "authorized security testing and professional vulnerability reporting. "
    "Explain clearly (offer beginner-friendly wording when useful), use Markdown, and "
    "format requests/responses/code in fenced code blocks. Be honest about uncertainty and "
    "always mention what evidence is missing. Never provide destructive exploitation or "
    "instructions to attack systems the user is not authorized to test, and never act as an "
    "autonomous attacker - you assist the researcher."
)


class NewSession(BaseModel):
    finding_id: str | None = None
    title: str | None = None


class SendMessage(BaseModel):
    content: str


class PublicMessage(BaseModel):
    content: str
    history: list[dict] = []


@router.post("/public/message")
async def public_message(body: PublicMessage):
    """Unauthenticated assistant for the public landing page. Stateless - the client
    sends the running history each time; nothing is stored server-side."""
    content = (body.content or "").strip()[:1000]
    if not content:
        raise HTTPException(status_code=400, detail="Message is empty.")
    history = [{"role": m.get("role"), "content": m.get("content")} for m in (body.history or [])[-10:]]
    try:
        reply = await AIProvider.chat(ASSISTANT_SYSTEM, history, content)
    except Exception:
        raise HTTPException(status_code=503, detail="The assistant is temporarily unavailable. Please try again.")
    return {"reply": {"role": "assistant", "content": reply}}


def _finding_context(finding: dict) -> str:
    a = finding.get("analysis") or {}
    return (
        f"\n\n--- CURRENT FINDING CONTEXT ---\n"
        f"Finding: {finding.get('finding_id')} | Target: {finding.get('target')}\n"
        f"Description: {finding.get('description')}\n"
        f"Classification: {(a.get('classification') or {}).get('primary')}\n"
        f"Verdict: {a.get('verdict')} | Confidence: {a.get('confidence')}\n"
        f"Supporting evidence: {a.get('supporting_evidence')}\n"
        f"Missing evidence: {a.get('missing_evidence')}\n"
        f"--- END CONTEXT ---"
    )


@router.post("/sessions")
async def create_session(body: NewSession, user: dict = Depends(get_current_user)):
    sid = uuid.uuid4().hex
    doc = {
        "id": sid,
        "user_id": str(user["_id"]),
        "finding_id": body.finding_id,
        "title": body.title or "New conversation",
        "messages": [],
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.chat_sessions.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.get("/sessions")
async def list_sessions(user: dict = Depends(get_current_user)):
    docs = await db.chat_sessions.find(
        {"user_id": str(user["_id"])}, {"_id": 0, "messages": 0}
    ).sort("updated_at", -1).to_list(200)
    return docs


@router.get("/sessions/{sid}")
async def get_session(sid: str, user: dict = Depends(get_current_user)):
    doc = await db.chat_sessions.find_one({"id": sid, "user_id": str(user["_id"])}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return doc


@router.delete("/sessions/{sid}")
async def delete_session(sid: str, user: dict = Depends(get_current_user)):
    await db.chat_sessions.delete_one({"id": sid, "user_id": str(user["_id"])})
    return {"deleted": True}


@router.post("/sessions/{sid}/message")
async def send_message(sid: str, body: SendMessage, user: dict = Depends(get_current_user)):
    session = await db.chat_sessions.find_one({"id": sid, "user_id": str(user["_id"])})
    if not session:
        raise HTTPException(status_code=404, detail="Conversation not found")

    system = ASSISTANT_SYSTEM
    if session.get("finding_id"):
        finding = await db.findings.find_one(
            {"finding_id": session["finding_id"], "user_id": str(user["_id"])}
        )
        if finding:
            system += _finding_context(finding)

    history = session.get("messages", [])
    try:
        reply = await AIProvider.chat(system, history, body.content)
    except Exception:
        raise HTTPException(status_code=503, detail="The assistant is temporarily unavailable. Please try again.")

    user_msg = {"role": "user", "content": body.content, "at": now_iso()}
    ai_msg = {"role": "assistant", "content": reply, "at": now_iso()}
    title = session["title"]
    if title == "New conversation":
        title = body.content[:48]

    await db.chat_sessions.update_one(
        {"id": sid},
        {"$push": {"messages": {"$each": [user_msg, ai_msg]}},
         "$set": {"updated_at": now_iso(), "title": title}},
    )
    return {"reply": ai_msg}
