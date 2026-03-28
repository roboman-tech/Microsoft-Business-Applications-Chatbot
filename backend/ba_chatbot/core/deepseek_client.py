import logging
import threading
from typing import Any

import httpx

from ba_chatbot.core.config import settings

logger = logging.getLogger(__name__)

_httpx_lock = threading.Lock()
_httpx_client: httpx.Client | None = None


def _get_client() -> httpx.Client:
    global _httpx_client
    if _httpx_client is not None:
        return _httpx_client
    with _httpx_lock:
        if _httpx_client is None:
            _httpx_client = httpx.Client(
                timeout=httpx.Timeout(120.0),
                limits=httpx.Limits(max_keepalive_connections=8, max_connections=16),
            )
    return _httpx_client


def close_deepseek_http_client() -> None:
    global _httpx_client
    with _httpx_lock:
        if _httpx_client is not None:
            _httpx_client.close()
            _httpx_client = None


def chat_completion(
    messages: list[dict[str, str]],
    temperature: float = 0.5,
) -> tuple[str, dict[str, Any] | None]:
    """
    OpenAI-compatible chat completion. Returns (assistant_text, error_dict or None).
    error_dict keys: code, message — present when the call failed or key is missing.
    """
    if not (settings.deepseek_api_key or "").strip():
        return "", {
            "code": "missing_api_key",
            "message": "Add your API key in backend/.env and restart the server.",
        }

    url = f"{settings.deepseek_base_url.rstrip('/')}/chat/completions"
    body = {
        "model": settings.deepseek_chat_model,
        "messages": messages,
        "temperature": temperature,
    }
    headers = {
        "Authorization": f"Bearer {settings.deepseek_api_key.strip()}",
        "Content-Type": "application/json",
    }
    try:
        r = _get_client().post(url, json=body, headers=headers)
        r.raise_for_status()
        data = r.json()
        content = (data.get("choices") or [{}])[0].get("message", {}).get("content") or ""
        return content.strip(), None
    except httpx.HTTPStatusError as e:
        text = (e.response.text or "")[:500]
        logger.warning("Chat API HTTP %s: %s", e.response.status_code, text)
        return "", {
            "code": "http_error",
            "message": f"The chat service returned HTTP {e.response.status_code}. {text}",
        }
    except httpx.RequestError as e:
        logger.warning("Chat API request failed: %s", e)
        return "", {
            "code": "network_error",
            "message": f"Could not reach the chat service: {e!s}",
        }
