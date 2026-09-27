"""
analysis.py
-----------
The structured analysis PIPELINE (the heart of the product).

The spec is clear that this must NOT be "user input -> LLM -> answer". So we run
these ordered steps and store the result on the finding document:

  1. Evidence extraction   -> vision/OCR on screenshots + video frames
  2. Evidence normalization-> collect everything into one text block
  3. Knowledge base lookup -> RAG retrieval of relevant CWE/OWASP entries
  4. Classification + confidence + missing evidence + severity + false positives
     + CWE/OWASP mapping + novelty  (one carefully-instructed JSON call)
  5. Store, marking clearly what is OBSERVED vs INFERRED vs MISSING.

The prompt hard-codes the safety rules from section 34 of the spec.
"""

import os

from ai_provider import AIProvider
from db import db, now_iso
from knowledge_base import retrieve, public_entry
from media_processing import image_bytes_to_b64, extract_video_frames
from storage import get_object

# System prompt: the AI's rules of engagement. Kept verbatim-ish from the spec.
ANALYSIS_SYSTEM = (
    "You are a careful vulnerability validation assistant for authorized security testing only. "
    "Follow these rules strictly:\n"
    "1. Never invent evidence, reproduction steps, or CWE numbers.\n"
    "2. Clearly separate what the user DEMONSTRATED from what you INFERRED.\n"
    "3. If evidence is insufficient, say so - do not force a classification.\n"
    "4. Never claim certainty from weak evidence; avoid false precision in confidence.\n"
    "5. Always list what evidence is MISSING to strengthen the finding.\n"
    "6. Always explain plausible false-positive reasons.\n"
    "7. Never call an unknown issue a zero-day; no matching known pattern does NOT prove novelty.\n"
    "8. Explain clearly in both beginner and technical language.\n"
    "Return STRICT JSON only, no prose outside the JSON."
)


async def _extract_evidence(finding: dict) -> tuple[list, list, list]:
    """Run vision on screenshots and video frames. Returns (image_evidence, video_timeline, updated_evidence)."""
    evidence = finding.get("evidence", [])
    image_b64 = []
    image_refs = []
    video_timeline = []

    for ev in evidence:
        if not ev.get("storage_path"):
            continue  # e.g. the demo evidence has no real file
        if ev["kind"] == "image":
            try:
                data, _ = get_object(ev["storage_path"])
                b64 = image_bytes_to_b64(data)
            except Exception:
                b64 = None
            if b64:
                image_b64.append(b64)
                image_refs.append(ev)
        elif ev["kind"] == "video":
            try:
                data, _ = get_object(ev["storage_path"])
                ext = os.path.splitext(ev.get("filename", "v.mp4"))[1] or ".mp4"
                frames = extract_video_frames(data, ext)
            except Exception:
                frames = []
            if frames:
                frame_b64 = [f["b64"] for f in frames if f["b64"]]
                extracted = await AIProvider.analyze_images(frame_b64)
                timeline = []
                for idx, f in enumerate(frames):
                    summary = extracted[idx].get("summary", "") if idx < len(extracted) else ""
                    timeline.append({
                        "timestamp": f["label"],
                        "timestamp_sec": f["timestamp_sec"],
                        "event": summary or "Frame captured",
                        "evidence_id": ev["id"],
                        "thumb": "data:image/jpeg;base64," + f["b64"] if f["b64"] else None,
                    })
                ev["timeline"] = timeline
                video_timeline.extend(timeline)

    # vision extraction on the screenshots (one batched call)
    image_evidence = await AIProvider.analyze_images(image_b64) if image_b64 else []
    for ref, extr in zip(image_refs, image_evidence):
        ref["extracted"] = extr

    return image_evidence, video_timeline, evidence


def _normalize(finding: dict, image_evidence: list, video_timeline: list) -> str:
    """Step 2: fold every piece of evidence into a single readable block for the AI."""
    parts = [
        f"TARGET: {finding.get('target')}",
        f"TARGET TYPE: {finding.get('target_type', 'url')}",
        f"USER DESCRIPTION (may be English/Hindi/Hinglish - understand and normalise): {finding.get('description')}",
    ]
    adv = finding.get("advanced", {})
    for label, key in [("HTTP REQUEST", "http_request"), ("HTTP RESPONSE", "http_response"),
                       ("HEADERS", "headers"), ("CURL", "curl"), ("NOTES", "notes")]:
        if adv.get(key):
            parts.append(f"{label}:\n{adv[key]}")

    if image_evidence:
        parts.append("SCREENSHOT EVIDENCE (extracted by vision, treat as observed):")
        for i, ie in enumerate(image_evidence, 1):
            parts.append(f"  Screenshot {i}: {ie}")
    if video_timeline:
        parts.append("VIDEO TIMELINE (observed):")
        for t in video_timeline:
            parts.append(f"  {t['timestamp']} - {t['event']}")
    return "\n\n".join(parts)


def _build_prompt(normalized: str, kb_entries: list) -> str:
    kb_text = "\n".join(
        f"- {e['name']} ({e['cwe']}, {e['owasp']}). Required evidence: {'; '.join(e['required_evidence'])}. "
        f"Common false positives: {'; '.join(e['false_positives'])}."
        for e in kb_entries
    ) or "No strong knowledge-base match was found by keyword retrieval."

    return f"""Analyse the following authorized security finding.

=== EVIDENCE (normalized) ===
{normalized}

=== KNOWLEDGE BASE CONTEXT (trusted references - keep separate from your own inference) ===
{kb_text}

Return STRICT JSON with EXACTLY this shape:
{{
  "summary": "1-3 sentences: what the user appears to have discovered",
  "classification": {{
    "primary": "vulnerability category name or 'Unknown / Needs More Evidence'",
    "alternatives": ["other plausible categories"],
    "is_uncertain": true
  }},
  "verdict": "likely_vulnerability | insufficient_evidence | likely_not_vulnerability",
  "confidence": 0,
  "confidence_explanation": "plain-language reason for the confidence number",
  "supporting_evidence": ["things the user actually demonstrated"],
  "missing_evidence": ["specific evidence needed to prove/strengthen this"],
  "cwe": [{{"id": "CWE-###", "name": "..."}}],
  "owasp": ["A0X:2021 - ..."],
  "mapping_note": "explain the mapping, or 'Mapping requires manual review.'",
  "cvss": {{
    "vector": "CVSS:3.1/... or empty string if not enough info",
    "base_score": 0.0,
    "severity": "Critical|High|Medium|Low|Informational|Unknown",
    "metrics": {{"attack_vector":"","attack_complexity":"","privileges_required":"","user_interaction":"","scope":"","confidentiality":"","integrity":"","availability":""}},
    "explanation": "explain each chosen metric briefly"
  }},
  "false_positives": ["reasons the observed behaviour might NOT be a vulnerability"],
  "novelty": {{"result": "known_pattern | similar_known_pattern | no_matching_pattern", "explanation": "note that no match does NOT prove a zero-day"}},
  "beginner_explanation": "explain simply for someone new to VAPT",
  "technical_explanation": "explain for an experienced researcher"
}}

Rules: confidence must reflect evidence strength (low when evidence is weak). Do not invent CWE numbers or steps. JSON only."""


async def run_analysis(finding_id: str):
    """Background task: execute the full pipeline for one finding and persist results."""
    flt = {"finding_id": finding_id}
    finding = await db.findings.find_one(flt)
    if not finding:
        return
    try:
        await db.findings.update_one(flt, {"$set": {"status": "processing"}})

        # 1. evidence extraction (vision/OCR)
        image_evidence, video_timeline, evidence = await _extract_evidence(finding)

        # 3. knowledge base retrieval (RAG)
        kb_entries = retrieve(finding.get("description", "") + " " + str(image_evidence))

        # 2 + 4. normalize + one structured analysis call
        normalized = _normalize(finding, image_evidence, video_timeline)
        prompt = _build_prompt(normalized, kb_entries)
        analysis = await AIProvider.complete_json(ANALYSIS_SYSTEM, prompt)

        if not analysis:
            await db.findings.update_one(
                flt,
                {"$set": {"status": "failed", "error": "The AI analysis could not be completed. Please try again.", "updated_at": now_iso()}},
            )
            return

        # attach the trusted KB matches we used (kept separate from AI inference)
        analysis["kb_matches"] = [public_entry(e) for e in kb_entries]
        analysis["video_timeline"] = video_timeline
        analysis["ai_provider"] = f"{AIProvider.provider}:{AIProvider.model}"

        await db.findings.update_one(
            flt,
            {"$set": {
                "status": "analyzed",
                "analysis": analysis,
                "evidence": evidence,   # includes per-image extracted + video timeline
                "analyzed_at": now_iso(),
                "updated_at": now_iso(),
            }},
        )
    except Exception as exc:  # never leak stack traces to the user
        await db.findings.update_one(
            flt,
            {"$set": {"status": "failed", "error": "AI analysis temporarily unavailable. Please try again.",
                      "error_detail": str(exc)[:300], "updated_at": now_iso()}},
        )
