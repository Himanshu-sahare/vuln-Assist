"""
security_utils.py
-----------------
Small, self-contained security helpers used before we send anything to the AI.

Main job: SECRET / CREDENTIAL DETECTION.
Researchers often paste screenshots or HTTP requests that accidentally contain
API keys, tokens, cookies or passwords. Before analysing, we scan the text and
warn the user so they can redact sensitive values.

This module contains NO network calls on purpose - the product must never turn a
user-supplied URL into a server-side request (SSRF safety). We only look at text.
"""

import re

# Each rule = (human label, compiled regex). Kept intentionally simple & readable.
_SECRET_RULES = [
    ("AWS Access Key", re.compile(r"AKIA[0-9A-Z]{16}")),
    ("Google API Key", re.compile(r"AIza[0-9A-Za-z\-_]{35}")),
    ("Bearer / JWT token", re.compile(r"eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+")),
    ("Authorization header", re.compile(r"(?i)authorization:\s*(bearer|basic)\s+[A-Za-z0-9\-_\.=]+")),
    ("Session cookie", re.compile(r"(?i)(set-cookie|cookie):\s*[^;\n]*(session|token|auth|sid)[^;\n]*")),
    ("Private key block", re.compile(r"-----BEGIN (RSA |EC |OPENSSH |)PRIVATE KEY-----")),
    ("Slack token", re.compile(r"xox[baprs]-[0-9A-Za-z\-]{10,}")),
    ("Generic secret assignment", re.compile(r"(?i)(password|passwd|secret|api[_-]?key|token)\s*[=:]\s*['\"]?[^\s'\"]{6,}")),
]


def detect_secrets(text: str) -> list[dict]:
    """
    Return a list of warnings: [{type, sample}] for anything that looks sensitive.
    `sample` is a short, partially masked preview so the user can locate it.
    """
    if not text:
        return []
    findings = []
    seen = set()
    for label, rule in _SECRET_RULES:
        for match in rule.finditer(text):
            raw = match.group(0)
            key = (label, raw[:12])
            if key in seen:
                continue
            seen.add(key)
            masked = raw[:6] + "…" + raw[-4:] if len(raw) > 14 else raw[:4] + "…"
            findings.append({"type": label, "sample": masked})
    return findings


def redact_secrets(text: str) -> str:
    """Replace detected secret values with [REDACTED] - used before AI processing if asked."""
    if not text:
        return text
    for _, rule in _SECRET_RULES:
        text = rule.sub("[REDACTED]", text)
    return text
