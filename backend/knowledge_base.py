"""
knowledge_base.py
-----------------
A curated, in-code vulnerability knowledge base + a very small retrieval engine.

Design goals from the spec:
- Each record has name, CWE, OWASP category, description, required evidence,
  common false positives, impact, remediation and references.
- The knowledge base can be updated by editing THIS list only - the rest of the
  app does not need to change.
- `retrieve()` is our lightweight RAG step: given the user's finding text it scores
  each entry by keyword overlap and returns the most relevant ones. Those entries
  are then handed to the AI as trusted "Knowledge Base Evidence" (kept separate
  from the AI's own inference).

We do NOT claim this contains every vulnerability ever discovered.
"""

# --- The knowledge base -----------------------------------------------------
KNOWLEDGE_BASE = [
    {
        "id": "kb-idor",
        "name": "Insecure Direct Object Reference (IDOR) / BOLA",
        "cwe": "CWE-639",
        "owasp": "A01:2021 - Broken Access Control",
        "keywords": ["idor", "bola", "user id", "userid", "changed the id", "another user", "object reference", "access control", "unauthorized", "101 to 102", "increment"],
        "description": "The application exposes a reference to an internal object (like a database ID) and does not verify that the logged-in user is allowed to access that specific object.",
        "attack_pattern": "Change an identifier in a request (e.g. /account?id=101 -> id=102) and observe another user's data.",
        "required_evidence": [
            "A request containing the object identifier you control",
            "Proof that the returned resource belongs to a DIFFERENT user/account",
            "A comparison between authorised access and the unauthorised access",
        ],
        "false_positives": [
            "The resource may be intentionally public",
            "Server-side checks may exist that aren't visible in a single screenshot",
            "The two IDs may belong to the same account/tenant",
        ],
        "impact": "Unauthorised read or modification of other users' data.",
        "remediation": "Enforce per-object authorisation on the server for every request; use unpredictable identifiers where appropriate.",
        "references": ["https://owasp.org/Top10/A01_2021-Broken_Access_Control/", "https://cwe.mitre.org/data/definitions/639.html"],
    },
    {
        "id": "kb-xss",
        "name": "Cross-Site Scripting (XSS)",
        "cwe": "CWE-79",
        "owasp": "A03:2021 - Injection",
        "keywords": ["xss", "script", "alert(", "popup", "javascript", "reflected", "stored", "dom", "html injection", "onerror", "<img"],
        "description": "Untrusted input is rendered in a page without proper encoding, allowing attacker-controlled scripts to run in a victim's browser.",
        "attack_pattern": "Inject a payload such as <script>alert(1)</script> into a field and observe it executing.",
        "required_evidence": [
            "The exact injected payload",
            "Evidence the payload executed (e.g. alert box, DOM change)",
            "The context/parameter where it was injected",
        ],
        "false_positives": [
            "Payload shown as plain text (properly encoded) is NOT XSS",
            "Self-XSS with no delivery path to other users has limited impact",
        ],
        "impact": "Session theft, account takeover, defacement, phishing.",
        "remediation": "Context-aware output encoding, a strong Content-Security-Policy, and input validation.",
        "references": ["https://owasp.org/www-community/attacks/xss/", "https://cwe.mitre.org/data/definitions/79.html"],
    },
    {
        "id": "kb-sqli",
        "name": "SQL Injection",
        "cwe": "CWE-89",
        "owasp": "A03:2021 - Injection",
        "keywords": ["sql", "sqli", "injection", "' or 1=1", "union select", "database error", "syntax error", "mysql", "postgres", "sqlite"],
        "description": "User input is concatenated into a SQL query, letting an attacker alter the query's logic.",
        "attack_pattern": "Insert characters like ' OR 1=1 -- and observe changed behaviour or database errors.",
        "required_evidence": [
            "The injected input and the affected parameter",
            "Evidence of impact: a SQL error, authentication bypass, or extracted data",
        ],
        "false_positives": [
            "A generic 500 error is not proof of SQLi by itself",
            "Client-side validation errors are unrelated",
        ],
        "impact": "Full database compromise, data theft, authentication bypass.",
        "remediation": "Use parameterised queries / prepared statements and least-privilege DB accounts.",
        "references": ["https://owasp.org/www-community/attacks/SQL_Injection", "https://cwe.mitre.org/data/definitions/89.html"],
    },
    {
        "id": "kb-ssrf",
        "name": "Server-Side Request Forgery (SSRF)",
        "cwe": "CWE-918",
        "owasp": "A10:2021 - Server-Side Request Forgery",
        "keywords": ["ssrf", "server side request", "169.254", "metadata", "internal", "localhost", "url fetch", "webhook", "redirect internal"],
        "description": "The server can be tricked into making requests to arbitrary destinations, including internal-only services.",
        "attack_pattern": "Supply an internal URL (e.g. http://169.254.169.254/) to a feature that fetches URLs.",
        "required_evidence": [
            "The parameter that accepts a URL",
            "Evidence the server actually made the request (internal response, timing, or callback)",
        ],
        "false_positives": ["Client-side redirects are not SSRF", "A blocked/validated URL is expected behaviour"],
        "impact": "Access to internal services, cloud metadata credentials, internal port scanning.",
        "remediation": "Allow-list destinations, block internal ranges, disable unused URL schemes.",
        "references": ["https://owasp.org/Top10/A10_2021-Server-Side_Request_Forgery_%28SSRF%29/", "https://cwe.mitre.org/data/definitions/918.html"],
    },
    {
        "id": "kb-csrf",
        "name": "Cross-Site Request Forgery (CSRF)",
        "cwe": "CWE-352",
        "owasp": "A01:2021 - Broken Access Control",
        "keywords": ["csrf", "cross site request", "no csrf token", "state changing", "forged request"],
        "description": "A state-changing action can be triggered from another site because the request lacks an anti-CSRF token.",
        "attack_pattern": "Craft an auto-submitting form on an attacker page that performs an action as the victim.",
        "required_evidence": ["A state-changing request with no unpredictable token", "Proof the action succeeds cross-origin"],
        "false_positives": ["SameSite cookies or existing tokens may already prevent it", "GET-only/idempotent actions have low impact"],
        "impact": "Actions performed on behalf of an authenticated victim.",
        "remediation": "Anti-CSRF tokens, SameSite cookies, and re-authentication for sensitive actions.",
        "references": ["https://owasp.org/www-community/attacks/csrf", "https://cwe.mitre.org/data/definitions/352.html"],
    },
    {
        "id": "kb-cors",
        "name": "CORS Misconfiguration",
        "cwe": "CWE-942",
        "owasp": "A05:2021 - Security Misconfiguration",
        "keywords": ["cors", "access-control-allow-origin", "allow origin", "wildcard", "credentials true"],
        "description": "Overly permissive Cross-Origin Resource Sharing headers let untrusted sites read authenticated responses.",
        "attack_pattern": "Send a request with a malicious Origin and observe it reflected with Allow-Credentials: true.",
        "required_evidence": ["The response headers showing the reflected Origin", "Whether credentials are allowed"],
        "false_positives": ["Public APIs with no credentials may intentionally allow all origins"],
        "impact": "Theft of sensitive authenticated data across origins.",
        "remediation": "Strictly allow-list trusted origins; never combine wildcard origin with credentials.",
        "references": ["https://cwe.mitre.org/data/definitions/942.html"],
    },
    {
        "id": "kb-authn",
        "name": "Broken Authentication / Session Management",
        "cwe": "CWE-287",
        "owasp": "A07:2021 - Identification and Authentication Failures",
        "keywords": ["login", "authentication", "session", "logout", "token not expiring", "weak password", "no rate limit login", "bypass login"],
        "description": "Weaknesses in login, session handling or credential management that let attackers impersonate users.",
        "attack_pattern": "Reuse an old session, bypass login, or brute-force weak credentials.",
        "required_evidence": ["The authentication flow observed", "Evidence of the weakness (e.g. session valid after logout)"],
        "false_positives": ["Expected 'remember me' behaviour", "Rate limits that exist but weren't triggered"],
        "impact": "Account takeover and impersonation.",
        "remediation": "Rotate sessions on login, expire tokens, enforce MFA and rate limiting.",
        "references": ["https://cwe.mitre.org/data/definitions/287.html"],
    },
    {
        "id": "kb-info",
        "name": "Information Disclosure / Sensitive Data Exposure",
        "cwe": "CWE-200",
        "owasp": "A01:2021 - Broken Access Control",
        "keywords": ["information disclosure", "stack trace", "debug", "verbose error", "exposed", "sensitive data", ".git", "backup", "directory listing", "api key exposed"],
        "description": "The application reveals sensitive technical or user information that aids an attacker.",
        "attack_pattern": "Trigger an error or access a file that reveals internal details.",
        "required_evidence": ["The exposed content", "Why it is sensitive"],
        "false_positives": ["Intentionally public information", "Generic error pages with no useful detail"],
        "impact": "Aids further attacks; may directly leak secrets or PII.",
        "remediation": "Disable verbose errors in production, remove backups, restrict sensitive files.",
        "references": ["https://cwe.mitre.org/data/definitions/200.html"],
    },
    {
        "id": "kb-openredirect",
        "name": "Open Redirect",
        "cwe": "CWE-601",
        "owasp": "A01:2021 - Broken Access Control",
        "keywords": ["open redirect", "redirect", "returnurl", "next=", "url=", "phishing redirect"],
        "description": "A redirect parameter accepts arbitrary external URLs, enabling phishing.",
        "attack_pattern": "Set a redirect parameter to an external site and observe the redirect.",
        "required_evidence": ["The redirect parameter", "Proof the browser is sent to an attacker-controlled domain"],
        "false_positives": ["Redirects limited to same-origin paths are not exploitable"],
        "impact": "Convincing phishing and OAuth token theft in some flows.",
        "remediation": "Allow-list redirect targets or use relative paths only.",
        "references": ["https://cwe.mitre.org/data/definitions/601.html"],
    },
    {
        "id": "kb-ratelimit",
        "name": "Missing Rate Limiting / Brute Force",
        "cwe": "CWE-307",
        "owasp": "A07:2021 - Identification and Authentication Failures",
        "keywords": ["rate limit", "brute force", "no throttling", "otp", "too many requests", "429"],
        "description": "An endpoint allows unlimited attempts, enabling brute force or resource abuse.",
        "attack_pattern": "Repeat a request many times (e.g. OTP guesses) without being blocked.",
        "required_evidence": ["Many attempts succeeding without a block", "The security-relevant action being repeated (e.g. OTP, login)"],
        "false_positives": ["Non-sensitive endpoints", "Rate limits that exist but weren't reached"],
        "impact": "Credential/OTP brute force, resource exhaustion.",
        "remediation": "Add per-account and per-IP throttling, lockouts, and CAPTCHAs.",
        "references": ["https://cwe.mitre.org/data/definitions/307.html"],
    },
]


def _tokenize(text: str) -> str:
    return (text or "").lower()


def retrieve(text: str, limit: int = 3) -> list[dict]:
    """
    RAG retrieval: score each KB entry by how many of its keywords appear in the
    user's finding text and return the top matches. Simple, transparent, and
    good enough to give the AI relevant grounding context.
    """
    haystack = _tokenize(text)
    scored = []
    for entry in KNOWLEDGE_BASE:
        score = sum(1 for kw in entry["keywords"] if kw in haystack)
        if score:
            scored.append((score, entry))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [e for _, e in scored[:limit]]


def public_entry(entry: dict) -> dict:
    """KB entry without the internal keyword list, for API/UI display."""
    return {k: v for k, v in entry.items() if k != "keywords"}
