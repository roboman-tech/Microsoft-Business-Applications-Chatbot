from fastapi import APIRouter

from ba_chatbot.core.config import settings

router = APIRouter(tags=["health"])


@router.get("/api/health")
def health():
    return {
        "status": "ok",
        "model_configured": bool((settings.deepseek_api_key or "").strip()),
    }
