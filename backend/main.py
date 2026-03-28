import sys
from contextlib import asynccontextmanager
from pathlib import Path

_BACKEND = Path(__file__).resolve().parent
_ROOT = _BACKEND.parent
if str(_BACKEND) not in sys.path:
    sys.path.insert(0, str(_BACKEND))

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(_BACKEND / ".env")

from ba_chatbot.api import chat, documents, health
from ba_chatbot.core.config import settings
from ba_chatbot.core.deepseek_client import close_deepseek_http_client
from ba_chatbot.db.session import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    (_ROOT / "data").mkdir(parents=True, exist_ok=True)
    init_db()
    yield
    close_deepseek_http_client()


app = FastAPI(
    title="Microsoft Business Applications Chatbot API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(documents.router)
app.include_router(chat.router)
