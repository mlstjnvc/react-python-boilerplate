import pytest
from fastapi.testclient import TestClient

from app import main


def test_health_returns_ok() -> None:
    client = TestClient(main.app)

    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_ready_returns_ready_when_database_is_reachable(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "database_is_reachable", lambda: True)
    client = TestClient(main.app)

    response = client.get("/api/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


def test_ready_returns_503_when_database_is_unreachable(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "database_is_reachable", lambda: False)
    client = TestClient(main.app)

    response = client.get("/api/ready")

    assert response.status_code == 503
    assert response.json() == {"status": "unavailable"}
