from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.db import database_is_reachable


def create_app() -> FastAPI:
    settings = get_settings()
    is_production = settings.app_env == "production"

    app = FastAPI(
        title="Boilerplate API",
        version="0.1.0",
        # Interactive API docs are only exposed outside production.
        docs_url=None if is_production else "/api/docs",
        openapi_url=None if is_production else "/api/openapi.json",
    )

    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    @app.get("/api/health")
    def health() -> dict[str, str]:
        """Liveness probe: the process is up and serving requests."""
        return {"status": "ok"}

    @app.get("/api/ready", response_model=None)
    def ready() -> dict[str, str] | JSONResponse:
        """Readiness probe: the process can reach its dependencies (the database)."""
        if database_is_reachable():
            return {"status": "ready"}
        return JSONResponse({"status": "unavailable"}, status_code=503)

    return app


app = create_app()
