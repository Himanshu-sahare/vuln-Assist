"""
reports.py
----------
Generate the professional vulnerability report, run a quality check on it, and
export it to Markdown / TXT / JSON / PDF.

Key safety rule: reproduction steps and PoC are based ONLY on evidence the
researcher supplied. The prompt forbids inventing steps.
"""

import io
import json

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable

from ai_provider import AIProvider

REPORT_SYSTEM = (
    "You are a professional security report writer for authorized testing. "
    "Write clearly and never invent evidence, reproduction steps or CWE numbers. "
    "Base 'Steps to Reproduce' and 'Proof of Concept' ONLY on the evidence provided. "
    "Do not write destructive exploitation instructions. Return STRICT JSON only."
)

DISCLAIMER = (
    "This report was generated with AI assistance and REQUIRES human review. "
    "AI analysis is an aid, not an authoritative determination of vulnerability "
    "validity, CVE status, or bug-bounty acceptance. The researcher is responsible "
    "for verifying the finding. Only test systems you are authorized to test."
)


async def generate_report(finding: dict) -> dict:
    """Ask the AI to draft the structured report from the finding + its analysis."""
    analysis = finding.get("analysis", {})
    evidence_refs = []
    for ev in finding.get("evidence", []):
        evidence_refs.append(f"{ev['kind']}: {ev['filename']}")

    prompt = f"""Draft a professional vulnerability report as STRICT JSON.

TARGET: {finding.get('target')}
DESCRIPTION: {finding.get('description')}
ANALYSIS SUMMARY: {analysis.get('summary')}
CLASSIFICATION: {analysis.get('classification', {}).get('primary')}
VERDICT: {analysis.get('verdict')}
CWE: {analysis.get('cwe')}
OWASP: {analysis.get('owasp')}
CVSS: {analysis.get('cvss')}
SUPPORTING EVIDENCE: {analysis.get('supporting_evidence')}
ADVANCED EVIDENCE: {finding.get('advanced')}
EVIDENCE FILES: {evidence_refs}
VIDEO TIMELINE: {analysis.get('video_timeline')}

Return JSON exactly:
{{
  "title": "concise vulnerability title",
  "severity": "Critical|High|Medium|Low|Informational",
  "vuln_type": "e.g. Broken Access Control / IDOR",
  "cwe": "CWE-### or empty",
  "affected_asset": "the target domain",
  "affected_endpoint": "endpoint if known, else empty",
  "summary": "professional executive summary",
  "description": "detailed technical description",
  "steps_to_reproduce": ["step 1", "step 2"],
  "expected_result": "what should happen",
  "actual_result": "what was observed",
  "impact": "security impact grounded in evidence",
  "evidence_refs": "reference the screenshots/video timestamps/requests provided",
  "poc": "a safe, minimal-impact proof-of-concept description (no destructive actions)",
  "remediation": "defensive remediation guidance",
  "references": ["relevant CWE/OWASP links"]
}}
Only use steps and PoC supported by the evidence above. JSON only."""

    report = await AIProvider.complete_json(REPORT_SYSTEM, prompt)
    return report or {}


async def quality_check(report: dict) -> dict:
    """Second AI pass that reviews the report for the checklist in the spec."""
    prompt = f"""Review this vulnerability report JSON and return STRICT JSON:
{json.dumps(report)[:6000]}

Return:
{{
  "score": 0-100,
  "checks": [
    {{"item": "Vulnerability clearly described", "pass": true, "note": ""}},
    {{"item": "Affected target specified", "pass": true, "note": ""}},
    {{"item": "Reproduction steps understandable", "pass": true, "note": ""}},
    {{"item": "Expected vs actual behaviour clear", "pass": true, "note": ""}},
    {{"item": "Impact explained", "pass": true, "note": ""}},
    {{"item": "Evidence included", "pass": true, "note": ""}},
    {{"item": "Severity justified", "pass": true, "note": ""}},
    {{"item": "No unsupported claims", "pass": true, "note": ""}},
    {{"item": "No invented steps", "pass": true, "note": ""}},
    {{"item": "No leaked credentials/secrets", "pass": true, "note": ""}}
  ],
  "suggestions": ["short actionable improvement suggestions"]
}}
JSON only."""
    result = await AIProvider.complete_json(
        "You are a strict but fair report reviewer. Return JSON only.", prompt
    )
    return result or {"score": 0, "checks": [], "suggestions": []}


# --- export helpers ---------------------------------------------------------
def to_markdown(finding: dict) -> str:
    r = finding.get("report", {})
    steps = "\n".join(f"{i}. {s}" for i, s in enumerate(r.get("steps_to_reproduce", []), 1))
    refs = "\n".join(f"- {x}" for x in r.get("references", []))
    return f"""# Vulnerability Report

**Finding ID:** {finding.get('finding_id')}
**Date:** {finding.get('created_at', '')[:10]}
**Target:** {r.get('affected_asset') or finding.get('target')}

## Title
{r.get('title', '')}

## Severity
{r.get('severity', '')}

## Vulnerability Type
{r.get('vuln_type', '')}

## CWE
{r.get('cwe', '')}

## Affected Asset
{r.get('affected_asset', '')}

## Affected Endpoint
{r.get('affected_endpoint', '')}

## Summary
{r.get('summary', '')}

## Description
{r.get('description', '')}

## Steps to Reproduce
{steps}

## Expected Result
{r.get('expected_result', '')}

## Actual Result
{r.get('actual_result', '')}

## Impact
{r.get('impact', '')}

## Evidence
{r.get('evidence_refs', '')}

## Proof of Concept
{r.get('poc', '')}

## Remediation
{r.get('remediation', '')}

## References
{refs}

---
_{DISCLAIMER}_
"""


def to_text(finding: dict) -> str:
    # A plain-text export = markdown minus the markdown symbols.
    md = to_markdown(finding)
    for ch in ["#", "**", "_"]:
        md = md.replace(ch, "")
    return md


def to_json(finding: dict) -> str:
    payload = {
        "finding_id": finding.get("finding_id"),
        "target": finding.get("target"),
        "created_at": finding.get("created_at"),
        "analysis": finding.get("analysis"),
        "report": finding.get("report"),
        "disclaimer": DISCLAIMER,
    }
    return json.dumps(payload, indent=2, default=str)


def to_pdf(finding: dict) -> bytes:
    """Render a clean, professional PDF using reportlab."""
    r = finding.get("report", {})
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, topMargin=20 * mm, bottomMargin=18 * mm,
                            leftMargin=18 * mm, rightMargin=18 * mm)
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("h1", parent=styles["Title"], fontSize=20, textColor=colors.HexColor("#0f172a"))
    h2 = ParagraphStyle("h2", parent=styles["Heading2"], fontSize=12, textColor=colors.HexColor("#4338ca"), spaceBefore=10)
    body = ParagraphStyle("body", parent=styles["Normal"], fontSize=9.5, leading=14, textColor=colors.HexColor("#1e293b"))
    meta = ParagraphStyle("meta", parent=styles["Normal"], fontSize=9, textColor=colors.HexColor("#64748b"))
    disc = ParagraphStyle("disc", parent=styles["Normal"], fontSize=8, textColor=colors.HexColor("#94a3b8"), leading=11)

    def esc(t):
        return (str(t) if t is not None else "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    flow = [Paragraph("Vulnerability Report", h1), Spacer(1, 4)]
    flow.append(Paragraph(f"Finding ID: {esc(finding.get('finding_id'))} &nbsp;|&nbsp; "
                          f"Date: {esc(str(finding.get('created_at',''))[:10])} &nbsp;|&nbsp; "
                          f"Target: {esc(r.get('affected_asset') or finding.get('target'))}", meta))
    flow.append(Spacer(1, 6))
    flow.append(HRFlowable(width="100%", color=colors.HexColor("#e2e8f0")))

    sections = [
        ("Title", r.get("title")),
        ("Severity", r.get("severity")),
        ("Vulnerability Type", r.get("vuln_type")),
        ("CWE", r.get("cwe")),
        ("Affected Endpoint", r.get("affected_endpoint")),
        ("Summary", r.get("summary")),
        ("Description", r.get("description")),
    ]
    for label, val in sections:
        if val:
            flow += [Paragraph(label, h2), Paragraph(esc(val), body)]

    if r.get("steps_to_reproduce"):
        flow.append(Paragraph("Steps to Reproduce", h2))
        for i, s in enumerate(r["steps_to_reproduce"], 1):
            flow.append(Paragraph(f"{i}. {esc(s)}", body))

    for label, key in [("Expected Result", "expected_result"), ("Actual Result", "actual_result"),
                       ("Impact", "impact"), ("Evidence", "evidence_refs"),
                       ("Proof of Concept", "poc"), ("Remediation", "remediation")]:
        if r.get(key):
            flow += [Paragraph(label, h2), Paragraph(esc(r[key]), body)]

    if r.get("references"):
        flow.append(Paragraph("References", h2))
        for ref in r["references"]:
            flow.append(Paragraph(esc(ref), body))

    flow += [Spacer(1, 12), HRFlowable(width="100%", color=colors.HexColor("#e2e8f0")),
             Spacer(1, 4), Paragraph(DISCLAIMER, disc)]
    doc.build(flow)
    return buf.getvalue()
