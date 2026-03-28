from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
_PROJECT_ROOT = _BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com/v1"
    deepseek_chat_model: str = "deepseek-chat"

    database_url: str = "sqlite:///" + (_PROJECT_ROOT / "data" / "app.db").resolve().as_posix()

    upload_dir: Path = _PROJECT_ROOT / "data" / "uploads"
    max_upload_mb: int = 50

    cors_origins: str = "http://127.0.0.1:5173,http://localhost:5173"

    # Max characters of document text injected into the model (approximate budget)
    max_context_chars: int = 100_000

    @property
    def cors_origins_list(self) -> list[str]:
        raw = (self.cors_origins or "").strip()
        if not raw:
            return ["*"]
        return [o.strip() for o in raw.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
