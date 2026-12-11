"""Shared Google Gemini client, retry/fallback handling, and JSON parsing helpers."""

import json
import logging
import time
from typing import Any, Dict, List

from google import genai
from google.genai import types

logger = logging.getLogger(__name__)

FALLBACK_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
    "gemini-3.6-flash",
]


class GeminiConfigurationError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing or unconfigured."""


class GeminiExecutionError(RuntimeError):
    """Raised when Gemini API returns an error or unparseable payload."""


def create_gemini_client(api_key: str) -> genai.Client:
    key = (api_key or "").strip()
    if not key or key == "your_google_gemini_api_key_here":
        raise GeminiConfigurationError(
            "GEMINI_API_KEY is not configured. Add a valid Google Gemini API key to backend/.env "
            "and restart the backend server."
        )
    return genai.Client(api_key=key)


def strip_json_fences(raw: str) -> str:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


def _is_transient_error(exc: Exception) -> bool:
    msg = str(exc).upper()
    return any(code in msg for code in ("503", "UNAVAILABLE", "429", "RESOURCE_EXHAUSTED", "DEADLINE_EXCEEDED"))


def generate_json_with_fallback(
    client: Any,
    primary_model: str,
    contents: str,
    system_instruction: str,
    temperature: float = 0.0,
) -> Dict[str, Any]:
    """
    Execute generate_content with transient-error backoff and automatic fallback across
    available Gemini Flash models when a model experiences temporary 503/429 spikes.
    """
    candidates: List[str] = [primary_model] + [m for m in FALLBACK_MODELS if m != primary_model]
    last_exc: Exception | None = None

    for model_name in candidates:
        for attempt in range(2):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        temperature=temperature,
                        response_mime_type="application/json",
                    ),
                )
                raw_text = response.text or ""
                try:
                    parsed = json.loads(strip_json_fences(raw_text))
                    if not isinstance(parsed, dict):
                        raise GeminiExecutionError("Gemini returned non-object JSON payload.")
                    return parsed
                except json.JSONDecodeError as json_exc:
                    logger.error("Malformed JSON from Gemini (%s): %s", model_name, raw_text[:400])
                    raise GeminiExecutionError("Gemini returned malformed JSON response.") from json_exc
            except GeminiExecutionError:
                raise
            except Exception as exc:
                last_exc = exc
                if _is_transient_error(exc):
                    logger.warning(
                        "Transient Gemini error on %s (attempt %d): %s",
                        model_name,
                        attempt + 1,
                        exc,
                    )
                    if attempt == 0:
                        time.sleep(0.8)
                        continue
                    break  # Move to next fallback model
                logger.error("Gemini request failed on %s: %s", model_name, exc)
                raise GeminiExecutionError(f"Gemini request failed: {exc}") from exc

    raise GeminiExecutionError(
        f"Gemini models are temporarily overloaded (503/429). Please retry in a few seconds. Last error: {last_exc}"
    ) from last_exc
