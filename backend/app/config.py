from functools import lru_cache
from pathlib import Path
from typing import Self

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL

# The repository's root .env, shared with Docker Compose. Resolved from this file rather than the
# working directory, so `uv run` from backend/ finds it. Inside a container it resolves to a path
# that does not exist, which is fine: Compose passes the values as real environment variables.
ROOT_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Application settings, loaded from environment variables and the root .env file.

    Every field can be overridden with an environment variable of the same name in
    upper case, e.g. ``DATABASE_URL`` or ``CORS_ORIGINS``. Real environment variables
    take precedence over the .env file.
    """

    model_config = SettingsConfigDict(env_file=ROOT_ENV_FILE, extra="ignore")

    app_env: str = "development"
    cors_origins: list[str] = ["http://localhost:3000"]

    # Used to build database_url when DATABASE_URL is not set, so a backend running on the host
    # uses the same credentials as the Compose database.
    postgres_user: str = "app"
    postgres_password: str = "app"
    postgres_db: str = "app"
    postgres_host: str = "localhost"
    postgres_port: int = 5432
    database_url: str = ""

    @model_validator(mode="after")
    def build_database_url(self) -> Self:
        if not self.database_url:
            self.database_url = URL.create(
                "postgresql+psycopg",
                username=self.postgres_user,
                password=self.postgres_password,
                host=self.postgres_host,
                port=self.postgres_port,
                database=self.postgres_db,
            ).render_as_string(hide_password=False)
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
