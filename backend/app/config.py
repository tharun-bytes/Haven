"""Configuration settings for Haven backend."""
from typing import List, Union, Optional
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
import json


class Settings(BaseSettings):
    """Haven application settings."""

    haven_env: str = "development"
    haven_debug: bool = True
    haven_port: int = 8001
    haven_host: str = "127.0.0.1"
    haven_database_url: str = "sqlite:///./haven.db"
    haven_cors_origins: Union[List[str], str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]
    haven_stale_threshold_seconds: int = 300
    haven_ai_enabled: bool = False
    haven_ai_provider: str = "none"  # "none", "gemini", "mock"
    haven_ai_api_key: Optional[str] = None
    haven_ai_model: str = "gemini-1.5-flash"
    haven_ai_timeout_seconds: float = 5.0

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("haven_cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            if v.startswith("[") and v.endswith("]"):
                try:
                    return json.loads(v)
                except Exception:
                    pass
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v


settings = Settings()
