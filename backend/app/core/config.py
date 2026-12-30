from functools import lru_cache
from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    APP_ENV: Literal["development", "staging", "production", "test"] = "development"
    APP_NAME: str = "Thoughts with Smoke API"
    API_V1_PREFIX: str = "/api/v1"
    DEBUG: bool = False

    FRONTEND_ORIGINS: str = "http://localhost:5173"
    DATABASE_URL: str = "postgresql+asyncpg://USER:PASSWORD@HOST:PORT/postgres?ssl=require"

    SUPABASE_URL: str = ""
    SUPABASE_JWKS_URL: str = ""
    SUPABASE_JWT_ISSUER: str = ""
    SUPABASE_JWT_AUDIENCE: str = "authenticated"
    SUPABASE_JWT_SECRET: str | None = None
    JWKS_CACHE_TTL_SECONDS: int = 3600

    @field_validator("API_V1_PREFIX")
    @classmethod
    def normalize_prefix(cls, value: str) -> str:
        prefix = value.strip().rstrip("/")
        if not prefix.startswith("/"):
            prefix = f"/{prefix}"
        return prefix

    @model_validator(mode="after")
    def derive_supabase_defaults_and_validate_cors(self) -> "Settings":
        base_url = self.SUPABASE_URL.strip().rstrip("/")
        if base_url:
            if not self.SUPABASE_JWKS_URL.strip():
                self.SUPABASE_JWKS_URL = f"{base_url}/auth/v1/.well-known/jwks.json"
            if not self.SUPABASE_JWT_ISSUER.strip():
                self.SUPABASE_JWT_ISSUER = f"{base_url}/auth/v1"

        if self.APP_ENV == "production":
            self.DEBUG = False
            origins = self.cors_origins
            if not origins or "*" in origins:
                raise ValueError(
                    "FRONTEND_ORIGINS must list explicit origin(s) in production (no wildcard '*')."
                )
        return self

    @property
    def cors_origins(self) -> list[str]:
        raw = self.FRONTEND_ORIGINS.strip()
        if not raw:
            return []
        return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
