from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings, loaded from environment variables and an optional .env file.

    Every field can be overridden with an environment variable of the same name in
    upper case, e.g. ``DATABASE_URL`` or ``CORS_ORIGINS``.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"
    cors_origins: list[str] = ["http://localhost:3000"]
    database_url: str = "postgresql+psycopg://app:app@localhost:5432/app"


@lru_cache
def get_settings() -> Settings:
    return Settings()
