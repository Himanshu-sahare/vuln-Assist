"""
routes_findings.py
------------------
All HTTP endpoints for findings: create, list (with filters), read, delete,
evidence upload/serve, run analysis, generate/edit/quality-check/export report,
submit feedback, plus the instant demo finding and dashboard stats.

Every endpoint depends on `get_current_user`, and every DB query is scoped to
`user_id` so a researcher can only ever touch their own findings (tenant isolation).
Uploaded files go to Emergent object storage; MongoDB stores the reference.
"""

import os
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel

from analysis import run_analysis
from auth import get_current_user
from db import db, now_iso, next_finding_id, clean
from media_processing import make_thumb
from reports import generate_report, quality_check, to_markdown, to_text, to_json, to_pdf
from security_utils import detect_secrets
from storage import put_object, get_object, APP_NAME
from demo_data import build_demo_finding

router = APIRouter(prefix="/findings", tags=["findings"])

ALLOWED_IMAGE = {".png", ".jpg", ".jpeg", ".webp", ".pdf"}
ALLOWED_VIDEO = {".mp4", ".mov", ".webm", ".mkv", ".avi", ".m4v"}
MAX_IMAGE_BYTES = 15 * 1024 * 1024
MAX_VIDEO_BYTES = 200 * 1024 * 1024


# --- request bodies ---------------------------------------------------------
class CreateFinding(BaseModel):
    target: str
    target_type: str = "url"
    description: str
    advanced: dict | None = None


class ReportUpdate(BaseModel):
    report: dict


class Feedback(BaseModel):
    correct_classification: str | None = None
    correct_severity: str | None = None
    verdict: str | None = None  # report_accepted | report_rejected | duplicate | informative | invalid
    note: str | None = None


# --- helpers ----------------------------------------------------------------
async def _owned(finding_id: str, user: dict) -> dict:
    """Load a finding that belongs to this user, or 404. Returns a JSON-safe dict."""
    doc = await db.findings.find_one({"finding_id": finding_id, "user_id": str(user["_id"])})
    if not doc:
        raise HTTPException(status_code=404, detail="Finding not found")
    return clean(doc)


def _filter(finding_id: str, user: dict) -> dict:
    """The scoped filter used for every update/delete (keeps tenant isolation)."""
    return {"finding_id": finding_id, "user_id": str(user["_id"])}


async def _log(user, action, finding_id=None):
    await db.audit_logs.insert_one({
        "user_id": str(user["_id"]), "action": action, "finding_id": finding_id, "created_at": now_iso()
    })


# --- create / list / read / delete -----------------------------------------
@router.post("")
async def create_finding(body: CreateFinding, user: dict = Depends(get_current_user)):
    fid = await next_finding_id()
    scan_text = body.description + " " + str(body.advanced or "")
    warnings = detect_secrets(scan_text)  # warn about pasted credentials up front
    doc = {
        "finding_id": fid,
        "user_id": str(user["_id"]),
        "target": body.target.strip(),
        "target_type": body.target_type,
        "description": body.description.strip(),
        "advanced": body.advanced or {},
        "evidence": [],
        "secret_warnings": warnings,
        "status": "draft",
        "analysis": None,
        "report": None,
        "report_versions": [],
        "quality_check": None,
        "feedback": None,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.findings.insert_one(doc)
    await _log(user, "finding.create", fid)
    return clean(doc)


@router.get("")
async def list_findings(
    user: dict = Depends(get_current_user),
    status: str | None = None,
    verdict: str | None = None,
    severity: str | None = None,
    search: str | None = None,
):
    query = {"user_id": str(user["_id"])}
    if status:
        query["status"] = status
    if verdict:
        query["analysis.verdict"] = verdict
    if severity:
        query["analysis.cvss.severity"] = severity
    if search:
        query["$or"] = [
            {"target": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
            {"finding_id": {"$regex": search, "$options": "i"}},
        ]
    docs = await db.findings.find(query).sort("created_at", -1).to_list(500)
    return [clean(d) for d in docs]


@router.get("/dashboard/stats")
async def dashboard_stats(user: dict = Depends(get_current_user)):
    findings = await db.findings.find({"user_id": str(user["_id"])}).sort("created_at", -1).to_list(1000)
    analyzed = [f for f in findings if f.get("status") == "analyzed"]

    def count_verdict(v):
        return sum(1 for f in analyzed if (f.get("analysis") or {}).get("verdict") == v)

    severity_dist = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0, "Informational": 0}
    for f in analyzed:
        sev = ((f.get("analysis") or {}).get("cvss") or {}).get("severity")
        if sev in severity_dist:
            severity_dist[sev] += 1

    return {
        "total": len(findings),
        "analyzed": len(analyzed),
        "likely_vulnerability": count_verdict("likely_vulnerability"),
        "insufficient_evidence": count_verdict("insufficient_evidence"),
        "likely_not_vulnerability": count_verdict("likely_not_vulnerability"),
        "reports_generated": sum(1 for f in findings if f.get("report")),
        "severity_distribution": severity_dist,
        "recent": [clean(f) for f in findings[:6]],
    }


@router.get("/{finding_id}")
async def get_finding(finding_id: str, user: dict = Depends(get_current_user)):
    return await _owned(finding_id, user)


@router.delete("/{finding_id}")
async def delete_finding(finding_id: str, user: dict = Depends(get_current_user)):
    await _owned(finding_id, user)  # ensures ownership
    await db.findings.delete_one(_filter(finding_id, user))
    await _log(user, "finding.delete", finding_id)
    return {"deleted": True}


# --- evidence ---------------------------------------------------------------
@router.post("/{finding_id}/evidence")
async def upload_evidence(finding_id: str, file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    await _owned(finding_id, user)
    ext = os.path.splitext(file.filename or "")[1].lower()

    if ext in ALLOWED_IMAGE:
        kind = "pdf" if ext == ".pdf" else "image"
        max_bytes = MAX_IMAGE_BYTES
    elif ext in ALLOWED_VIDEO:
        kind = "video"
        max_bytes = MAX_VIDEO_BYTES
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{ext}'. Allowed: images, PDF, and common video formats.")

    data = await file.read()
    if len(data) > max_bytes:
        limit = "15MB" if kind != "video" else "200MB"
        raise HTTPException(status_code=400, detail=f"File too large. Maximum for this type is {limit}.")

    eid = uuid.uuid4().hex[:12]
    storage_path = f"{APP_NAME}/uploads/{user['_id']}/{finding_id}/{eid}{ext}"
    content_type = file.content_type or "application/octet-stream"
    try:
        result = put_object(storage_path, data, content_type)
    except Exception:
        raise HTTPException(status_code=503, detail="File storage is temporarily unavailable. Please try again.")

    ev = {
        "id": eid,
        "kind": kind,
        "filename": file.filename,
        "mime": content_type,
        "size": result.get("size", len(data)),
        "storage_path": result.get("path", storage_path),
        "thumb": make_thumb(data) if kind == "image" else None,
        "extracted": None,
        "timeline": [],
        "uploaded_at": now_iso(),
    }
    await db.findings.update_one(_filter(finding_id, user),
                                 {"$push": {"evidence": ev}, "$set": {"updated_at": now_iso()}})
    await _log(user, "evidence.upload", finding_id)
    return {k: v for k, v in ev.items() if k != "storage_path"}


@router.delete("/{finding_id}/evidence/{eid}")
async def delete_evidence(finding_id: str, eid: str, user: dict = Depends(get_current_user)):
    await _owned(finding_id, user)
    # object storage has no hard-delete API; we drop the DB reference (source of truth)
    await db.findings.update_one(_filter(finding_id, user), {"$pull": {"evidence": {"id": eid}}})
    return {"deleted": True}


@router.get("/{finding_id}/evidence/{eid}/raw")
async def raw_evidence(finding_id: str, eid: str, user: dict = Depends(get_current_user)):
    finding = await _owned(finding_id, user)
    ev = next((e for e in finding.get("evidence", []) if e["id"] == eid), None)
    if not ev or not ev.get("storage_path"):
        raise HTTPException(status_code=404, detail="Evidence file not found")
    try:
        data, ctype = get_object(ev["storage_path"])
    except Exception:
        raise HTTPException(status_code=404, detail="Evidence file not found")
    return Response(content=data, media_type=ev.get("mime") or ctype)


# --- analysis ---------------------------------------------------------------
@router.post("/{finding_id}/analyze")
async def analyze(finding_id: str, background: BackgroundTasks, user: dict = Depends(get_current_user)):
    finding = await _owned(finding_id, user)
    if not finding.get("description") and not finding.get("evidence"):
        raise HTTPException(status_code=400, detail="Add a description or evidence before analysing.")
    await db.findings.update_one(_filter(finding_id, user), {"$set": {"status": "processing", "error": None}})
    background.add_task(run_analysis, finding_id)  # FND-... id that run_analysis queries by
    await _log(user, "finding.analyze", finding_id)
    return {"status": "processing"}


# --- report -----------------------------------------------------------------
@router.post("/{finding_id}/report")
async def make_report(finding_id: str, user: dict = Depends(get_current_user)):
    finding = await _owned(finding_id, user)
    if not finding.get("analysis"):
        raise HTTPException(status_code=400, detail="Analyse the finding before generating a report.")
    report = await generate_report(finding)
    if not report:
        raise HTTPException(status_code=503, detail="Report generation temporarily unavailable. Please try again.")
    await db.findings.update_one(
        _filter(finding_id, user),
        {"$set": {"report": report, "updated_at": now_iso()},
         "$push": {"report_versions": {"report": report, "at": now_iso(), "source": "ai"}}},
    )
    await _log(user, "report.generate", finding_id)
    return report


@router.put("/{finding_id}/report")
async def update_report(finding_id: str, body: ReportUpdate, user: dict = Depends(get_current_user)):
    await _owned(finding_id, user)
    await db.findings.update_one(
        _filter(finding_id, user),
        {"$set": {"report": body.report, "updated_at": now_iso()},
         "$push": {"report_versions": {"report": body.report, "at": now_iso(), "source": "human"}}},
    )
    return {"saved": True}


@router.post("/{finding_id}/report/quality-check")
async def report_quality(finding_id: str, user: dict = Depends(get_current_user)):
    finding = await _owned(finding_id, user)
    if not finding.get("report"):
        raise HTTPException(status_code=400, detail="Generate a report first.")
    result = await quality_check(finding["report"])
    await db.findings.update_one(_filter(finding_id, user), {"$set": {"quality_check": result}})
    return result


@router.get("/{finding_id}/report/export")
async def export_report(finding_id: str, format: str = "md", user: dict = Depends(get_current_user)):
    finding = await _owned(finding_id, user)
    if not finding.get("report"):
        raise HTTPException(status_code=400, detail="No report to export yet.")
    name = finding_id
    if format == "md":
        return Response(to_markdown(finding), media_type="text/markdown",
                        headers={"Content-Disposition": f'attachment; filename="{name}.md"'})
    if format == "txt":
        return Response(to_text(finding), media_type="text/plain",
                        headers={"Content-Disposition": f'attachment; filename="{name}.txt"'})
    if format == "json":
        return Response(to_json(finding), media_type="application/json",
                        headers={"Content-Disposition": f'attachment; filename="{name}.json"'})
    if format == "pdf":
        return Response(to_pdf(finding), media_type="application/pdf",
                        headers={"Content-Disposition": f'attachment; filename="{name}.pdf"'})
    raise HTTPException(status_code=400, detail="Unsupported format. Use md, txt, json or pdf.")


# --- feedback ---------------------------------------------------------------
@router.post("/{finding_id}/feedback")
async def submit_feedback(finding_id: str, body: Feedback, user: dict = Depends(get_current_user)):
    await _owned(finding_id, user)
    fb = body.model_dump(exclude_none=True)
    fb["at"] = now_iso()
    await db.findings.update_one(_filter(finding_id, user), {"$set": {"feedback": fb, "updated_at": now_iso()}})
    await _log(user, "feedback.submit", finding_id)
    return {"saved": True}


# --- instant demo -----------------------------------------------------------
@router.post("/demo/create")
async def create_demo(user: dict = Depends(get_current_user)):
    """Create a fully pre-analysed sample finding so the app can be explored instantly."""
    fid = await next_finding_id()
    doc = build_demo_finding(fid, str(user["_id"]))
    await db.findings.insert_one(doc)
    return clean(doc)
