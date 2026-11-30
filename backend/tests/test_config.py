from pathlib import Path

import pytest

from app.config import Settings


@pytest.fixture(autouse=True)
def clean_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("DATABASE_URL", "POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_DB"):
        monkeypatch.delenv(name, raising=False)


def test_database_url_is_built_from_postgres_variables(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("POSTGRES_USER", "alice")
    monkeypatch.setenv("POSTGRES_PASSWORD", "p@ss/word")
    monkeypatch.setenv("POSTGRES_DB", "shop")

    settings = Settings(_env_file=None)  # type: ignore[call-arg]

    # Special characters in the password are escaped so the URL stays valid.
    assert settings.database_url == "postgresql+psycopg://alice:p%40ss%2Fword@localhost:5432/shop"


def test_explicit_database_url_wins(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("POSTGRES_PASSWORD", "ignored")
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://u:p@db:5432/x")

    assert Settings(_env_file=None).database_url == "postgresql+psycopg://u:p@db:5432/x"  # type: ignore[call-arg]


def test_reads_values_from_env_file(tmp_path: Path) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text("POSTGRES_PASSWORD=fromfile\nAPP_ENV=production\n")

    settings = Settings(_env_file=env_file)  # type: ignore[call-arg]

    assert settings.app_env == "production"
    assert settings.database_url == "postgresql+psycopg://app:fromfile@localhost:5432/app"
