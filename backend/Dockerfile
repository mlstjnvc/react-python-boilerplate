# syntax=docker/dockerfile:1

# Shared base: Python plus uv. Dependency manifests are copied first so the
# dependency layer stays cached until pyproject.toml or uv.lock changes.
FROM python:3.14-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy
COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./

# ---------- development: hot reload, dev dependencies included ----------
FROM base AS dev
RUN uv sync --frozen --no-install-project
ENV PATH="/app/.venv/bin:$PATH"
COPY . .
EXPOSE 8000
# .venv lives in a named volume that outlives image rebuilds, so re-sync it on every start: this is
# a no-op when uv.lock is unchanged and picks up new dependencies without `docker compose down -v`.
CMD ["sh", "-c", "uv sync --frozen --no-install-project && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"]

# ---------- production dependencies (no dev group) ----------
FROM base AS deps
RUN uv sync --frozen --no-dev --no-install-project

# ---------- production: small, non-root, only the app package is copied ----------
FROM python:3.14-slim AS prod
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH" \
    APP_ENV=production
RUN groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --no-create-home app
WORKDIR /app
COPY --from=deps /app/.venv /app/.venv
COPY app ./app
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD ["python", "-c", "import sys, urllib.request; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=2).status == 200 else 1)"]
# --proxy-headers reads X-Forwarded-* from the reverse proxy. Uvicorn only trusts 127.0.0.1 by default,
# but Caddy runs in another container, so every source IP is trusted: keep port 8000 private behind it.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2", "--proxy-headers", "--forwarded-allow-ips", "*"]
