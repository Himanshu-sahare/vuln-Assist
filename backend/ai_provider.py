"""
ai_provider.py
--------------
The single place that talks to the Large Language Model.

Why an abstraction (the spec asked for a provider-independent `AIProvider`):
- The rest of the app only calls `AIProvider.complete_json(...)`,
  `AIProvider.analyze_images(...)` and `AIProvider.chat(...)`.
- If we ever switch from Gemini to another model, we only change THIS file.

We use Emergent's `emergentintegrations` library which routes to Gemini using the
universal EMERGENT_LLM_KEY. Model + provider are read from environment variables.

Images are sent as base64 (`ImageContent`) which Gemini's vision model understands,
so it doubles as our OCR + vision engine (extracting text, URLs, errors from
screenshots and video frames).
"""

import json
import os
import uuid

from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

_KEY = os.environ["EMERGENT_LLM_KEY"]
_PROVIDER = os.environ.get("LLM_PROVIDER", "gemini")
_MODEL = os.environ.get("LLM_MODEL", "gemini-3.1-pro-preview")


def _new_chat(system_message: str) -> LlmChat:
    """Create a fresh chat instance. We never reuse one across users/requests."""
    return LlmChat(
        api_key=_KEY,
        session_id=str(uuid.uuid4()),
        system_message=system_message,
    ).with_model(_PROVIDER, _MODEL)


def _extract_json(text: str) -> dict:
    """
    Models sometimes wrap JSON in ```json fences or add stray words.
    This pulls out the first {...} block and parses it. Returns {} on failure so
    callers can degrade gracefully instead of crashing.
    """
    if not text:
        return {}
    cleaned = text.strip()
    if "```" in cleaned:
        # take content between the first and last triple backticks
        parts = cleaned.split("```")
        for part in parts:
            p = part.strip()
            if p.startswith("json"):
                p = p[4:].strip()
            if p.startswith("{"):
                cleaned = p
                break
    start, end = cleaned.find("{"), cleaned.rfind("}")
    if start != -1 and end != -1:
        cleaned = cleaned[start : end + 1]
    try:
        return json.loads(cleaned)
    except Exception:
        return {}


class AIProvider:
    """Static-style helper. All methods are async and self-contained."""

    provider = _PROVIDER
    model = _MODEL

    @staticmethod
    async def complete_json(system: str, prompt: str, images: list[str] | None = None) -> dict:
        """
        Ask the model a question and expect a JSON object back.
        `images` is an optional list of base64 strings (screenshots / frames).
        """
        chat = _new_chat(system)
        contents = [ImageContent(image_base64=b64) for b64 in (images or [])]
        msg = UserMessage(text=prompt, file_contents=contents) if contents else UserMessage(text=prompt)
        reply = await chat.send_message(msg)
        return _extract_json(reply)

    @staticmethod
    async def complete_text(system: str, prompt: str) -> str:
        """Plain text answer (used for the report quality-check summary etc.)."""
        chat = _new_chat(system)
        return await chat.send_message(UserMessage(text=prompt))

    @staticmethod
    async def analyze_images(images_b64: list[str]) -> list[dict]:
        """
        Vision + OCR step: extract security-relevant evidence from screenshots.
        Returns one structured record per image.
        """
        if not images_b64:
            return []
        system = (
            "You are a precise security evidence extractor. Look ONLY at what is actually "
            "visible in each image. Never invent content. If something is not visible, omit it."
        )
        prompt = (
            "For EACH image provided (in order), extract security-relevant evidence and return "
            "a strict JSON object of the form:\n"
            '{"images": [{"visible_text": "...", "urls": [], "endpoints": [], '
            '"error_messages": [], "status_codes": [], "parameters": [], '
            '"user_identifiers": [], "security_observations": [], "summary": "one line of what this screenshot shows"}]}\n'
            "Only include what you can actually see. Return JSON only."
        )
        result = await AIProvider.complete_json(system, prompt, images=images_b64)
        return result.get("images", []) if isinstance(result, dict) else []

    @staticmethod
    async def chat(system: str, history: list[dict], user_text: str) -> str:
        """
        Assistant reply. We keep history in our own DB and replay the recent turns
        into the prompt (LlmChat only remembers within a single instance).
        """
        transcript = ""
        for m in history[-12:]:
            role = "User" if m["role"] == "user" else "Assistant"
            transcript += f"{role}: {m['content']}\n"
        prompt = f"{transcript}User: {user_text}\nAssistant:"
        chat = _new_chat(system)
        return await chat.send_message(UserMessage(text=prompt))
