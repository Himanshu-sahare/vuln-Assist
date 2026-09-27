"""
demo_data.py
------------
A fully pre-filled sample finding (a classic IDOR) so a new user can explore the
entire product instantly - analysis, confidence, missing evidence, severity and a
generated report - without spending an AI call. Uses the fictional target
`example.test` and no real company data, per the spec.
"""

from db import now_iso


def build_demo_finding(finding_id: str, user_id: str) -> dict:
    analysis = {
        "summary": "The researcher changed a numeric user identifier in a request (from 101 to 102) and appears to have viewed another account's profile information, suggesting a possible access-control weakness.",
        "classification": {
            "primary": "Broken Access Control / IDOR",
            "alternatives": ["Information Disclosure", "Authorization issue"],
            "is_uncertain": True,
        },
        "verdict": "likely_vulnerability",
        "confidence": 78,
        "confidence_explanation": "The request/response evidence and the visible identifier strongly suggest an IDOR, but we cannot fully confirm the returned data belongs to a different user without an ownership comparison.",
        "supporting_evidence": [
            "A request containing a user-controlled identifier (id=102) is visible",
            "The response returned profile data for that identifier",
            "The request appears to be authenticated as user 101",
        ],
        "missing_evidence": [
            "Proof that account 102 belongs to a DIFFERENT user (e.g. different email/name)",
            "A side-by-side comparison of authorised (id=101) vs unauthorised (id=102) access",
            "Confirmation that no server-side authorisation error was returned",
        ],
        "cwe": [{"id": "CWE-639", "name": "Authorization Bypass Through User-Controlled Key"}],
        "owasp": ["A01:2021 - Broken Access Control"],
        "mapping_note": "The behaviour matches IDOR (CWE-639) under OWASP A01. Confirm ownership to finalise the mapping.",
        "cvss": {
            "vector": "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N",
            "base_score": 6.5,
            "severity": "Medium",
            "metrics": {
                "attack_vector": "Network - exploitable over the internet",
                "attack_complexity": "Low - simply change an ID",
                "privileges_required": "Low - a normal authenticated account",
                "user_interaction": "None",
                "scope": "Unchanged",
                "confidentiality": "High - another user's data is exposed",
                "integrity": "None observed",
                "availability": "None observed",
            },
            "explanation": "Reading another user's data over the network with only a low-privileged account gives a Medium base score. Impact could rise if modification is also possible.",
        },
        "false_positives": [
            "Account 102 may actually belong to the same tester",
            "The profile may be intentionally public",
            "A hidden server-side check may exist that a single screenshot doesn't show",
        ],
        "novelty": {
            "result": "known_pattern",
            "explanation": "This matches the well-known IDOR pattern in the knowledge base. A known match means it is NOT novel - and equally, no match would never prove a zero-day.",
        },
        "beginner_explanation": "You asked the website for someone else's record just by changing a number in the address, and it showed you their information. Websites are supposed to check 'is this really YOUR record?' before answering. To prove it fully, show that the second record clearly belongs to a different person.",
        "technical_explanation": "The endpoint appears to authorise based on authentication alone rather than per-object ownership. Because the object reference (user id) is user-controlled and predictable, an authenticated attacker can enumerate and access other users' objects. Confirm with an ownership diff between id=101 and id=102 responses.",
        "kb_matches": [],
        "video_timeline": [
            {"timestamp": "00:04", "event": "Logged-in profile page for the tester's own account", "evidence_id": "demo"},
            {"timestamp": "00:12", "event": "Request intercepted and the id parameter modified", "evidence_id": "demo"},
            {"timestamp": "00:19", "event": "Server responds 200 OK with a different profile", "evidence_id": "demo"},
        ],
        "ai_provider": "demo",
    }

    report = {
        "title": "IDOR in Profile Endpoint Allows Access to Other Users' Data",
        "severity": "Medium",
        "vuln_type": "Broken Access Control / IDOR",
        "cwe": "CWE-639",
        "affected_asset": "example.test",
        "affected_endpoint": "/api/users/{id}/profile",
        "summary": "An authenticated user can view another user's profile by changing the numeric id in the request, indicating a missing per-object authorisation check.",
        "description": "The profile endpoint returns data based on a user-supplied id without verifying that the authenticated user owns that record. Changing id=101 to id=102 returned a different profile.",
        "steps_to_reproduce": [
            "Log in as a normal user (id 101).",
            "Open the profile request to /api/users/101/profile.",
            "Change the id in the request to 102 and replay it.",
            "Observe the response returns a different user's profile data.",
        ],
        "expected_result": "The server should reject the request or return only the authenticated user's own data.",
        "actual_result": "The server returned another user's profile with a 200 OK response.",
        "impact": "Unauthorised read access to other users' personal data; potential for mass enumeration of all user records.",
        "evidence_refs": "See screenshot of the modified request/response and the video timeline at 00:12 and 00:19.",
        "poc": "Authenticated as user 101, issue GET /api/users/102/profile. The response contains user 102's data instead of an authorisation error. (Non-destructive read-only demonstration.)",
        "remediation": "Enforce per-object authorisation on the server for every request, checking that the requested object belongs to the authenticated user. Consider unpredictable identifiers.",
        "references": [
            "https://owasp.org/Top10/A01_2021-Broken_Access_Control/",
            "https://cwe.mitre.org/data/definitions/639.html",
        ],
    }

    return {
        "finding_id": finding_id,
        "user_id": user_id,
        "target": "https://example.test",
        "target_type": "url",
        "description": "I changed the user ID from 101 to 102 in the profile request and I could see another user's information.",
        "advanced": {
            "http_request": "GET /api/users/102/profile HTTP/1.1\nHost: example.test\nAuthorization: Bearer <token-for-user-101>",
            "http_response": "HTTP/1.1 200 OK\nContent-Type: application/json\n\n{\"id\":102,\"name\":\"Another User\",\"email\":\"a***@example.test\"}",
            "headers": "",
            "curl": "curl 'https://example.test/api/users/102/profile' -H 'Authorization: Bearer <token>'",
            "notes": "This is a demo finding using the fictional target example.test.",
        },
        "evidence": [
            {"id": "demo", "kind": "image", "filename": "modified-request.png", "mime": "image/png",
             "size": 0, "path": None, "thumb": None, "extracted": {
                 "summary": "Screenshot placeholder: shows a request with id=102 and a 200 OK profile response.",
                 "urls": ["https://example.test/api/users/102/profile"], "endpoints": ["/api/users/{id}/profile"],
                 "status_codes": ["200"], "parameters": ["id"], "user_identifiers": ["101", "102"],
                 "security_observations": ["User-controlled id returns another account's data"], "visible_text": "", "error_messages": []},
             "timeline": [], "uploaded_at": now_iso(), "is_demo": True},
        ],
        "secret_warnings": [{"type": "Bearer / JWT token", "sample": "Bearer <t…101>"}],
        "status": "analyzed",
        "analysis": analysis,
        "report": report,
        "report_versions": [{"report": report, "at": now_iso(), "source": "ai"}],
        "quality_check": None,
        "feedback": None,
        "is_demo": True,
        "created_at": now_iso(),
        "updated_at": now_iso(),
        "analyzed_at": now_iso(),
    }
