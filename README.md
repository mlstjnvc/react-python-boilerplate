# React + Python Boilerplate

A starter template for **server-side rendered React apps**. It has a **React 19 + TypeScript** frontend on [TanStack Start](https://tanstack.com/start) and a **Python (FastAPI)** backend. One codebase runs in two modes:

- **Local development**: one command starts the database, the API with hot reload, and the TanStack Start dev server (SSR and hot module replacement).
- **Production**: reproducible, non-root container builds behind a reverse proxy that handles TLS.

Both modes share the same code, the same tests, and the same API contract. The only differences are configuration and Docker build targets, so a bug that shows up in production will very likely show up locally too.

This is the React sibling of `vue-python-boilerplate`. The backend and infrastructure are the same, and the frontend follows React best practices. See [Differences from the Vue boilerplate](#differences-from-the-vue-boilerplate). Every decision and its reasoning is recorded in [SPEC.md](SPEC.md).

---

## Contents

1. [Stack](#stack)
2. [Project structure](#project-structure)
3. [Prerequisites](#prerequisites)
4. [Quick start (Docker)](#quick-start-docker)
5. [Running without Docker](#running-without-docker)
6. [Configuration](#configuration)
7. [Day-to-day commands](#day-to-day-commands)
8. [Architecture](#architecture)
9. [How SSR talks to FastAPI](#how-ssr-talks-to-fastapi)
10. [API reference](#api-reference)
11. [Testing](#testing)
12. [Code quality](#code-quality)
13. [Production deployment](#production-deployment)
14. [CI](#ci)
15. [Extending the boilerplate](#extending-the-boilerplate)
16. [Troubleshooting](#troubleshooting)
17. [Differences from the Vue boilerplate](#differences-from-the-vue-boilerplate)
18. [Roadmap and known gaps](#roadmap-and-known-gaps)

---

## Stack

| Layer | Tool | Why |
|---|---|---|
| Frontend framework | [React 19](https://react.dev) on [TanStack Start 1.x](https://tanstack.com/start) | Server-side rendering, streaming, and type-safe routing in a Vite-based framework |
| Routing | [TanStack Router](https://tanstack.com/router) (file-based) | Fully type-checked paths, params, and loaders; automatic code splitting per route |
| SSR server | [Nitro](https://nitro.build) (Node output) | Bundles the server into a self-contained `.output/` directory, so the runtime image needs no `node_modules` |
| Frontend build | [Vite](https://vite.dev) | Fast dev server and HMR, optimized production builds |
| Language (frontend) | TypeScript in strict mode | Catches errors at compile time |
| Styling | CSS Modules | Component-scoped CSS with no dependency. Compiles to static files, which works with the strict CSP. |
| Frontend tests | [Vitest](https://vitest.dev) + jsdom | Shares Vite's config, Jest-compatible API |
| Frontend lint and format | ESLint 10 (flat config, `typescript-eslint`, `react-hooks`, `react-refresh`) and Prettier | `react-hooks` enforces the Rules of Hooks, which is a correctness concern, not style |
| Backend framework | [FastAPI](https://fastapi.tiangolo.com) | Typed request and response models, automatic OpenAPI docs |
| Backend server | Uvicorn | ASGI server; `--reload` in development, multiple workers in production |
| Configuration | pydantic-settings | Typed settings read from environment variables and `.env` |
| Database | PostgreSQL 16 (via SQLAlchemy 2.x and psycopg 3) | Robust default relational database |
| Python tooling | Python 3.14, [uv](https://docs.astral.sh/uv/) (dependencies and lockfile), Ruff, mypy (strict), pytest | Fast, consistent, and strict |
| Node | Node.js 26 LTS | The latest LTS line |
| Containers | Docker, Docker Compose | Same images locally and in production |
| Reverse proxy (production) | [Caddy 2](https://caddyserver.com) | Automatic HTTPS with a minimal config, plus the static security headers |
| CI | GitHub Actions | Runs lint, type checks, tests, and image builds on every push and pull request |

Global state, data-fetching, and component-testing libraries are intentionally left out. They get added one at a time when a feature needs them (see [Extending the boilerplate](#extending-the-boilerplate)).

---

## Project structure

```
react-python-boilerplate/
├── backend/                     # FastAPI application
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py            # Settings loaded from environment variables
│   │   ├── db.py                # SQLAlchemy engine and database health check
│   │   └── main.py              # App factory, routes, CORS
│   ├── tests/
│   │   └── test_health.py       # Endpoint tests
│   ├── Dockerfile               # Targets: dev, prod (multi-stage)
│   ├── pyproject.toml           # Dependencies, Ruff, mypy, pytest settings
│   ├── uv.lock                  # Locked Python dependencies
│   ├── .dockerignore
│   └── .gitignore
├── frontend/                    # React 19 + TanStack Start (SSR)
│   ├── src/
│   │   ├── routes/              # File-based routes (only route files live here)
│   │   │   ├── __root.tsx       # HTML document shell, <head>, layout, StrictMode
│   │   │   └── index.tsx        # "/" route: loader fetches the backend status
│   │   ├── api/
│   │   │   ├── health.ts        # Typed API functions; SSR vs browser base URL
│   │   │   └── health.test.ts
│   │   ├── components/
│   │   │   ├── AppShell.tsx     # Header + <main>
│   │   │   └── AppShell.module.css
│   │   ├── router.tsx           # getRouter(): creates the router (per request on the server)
│   │   ├── routeTree.gen.ts     # Generated by the Start plugin; committed
│   │   ├── server.ts            # Custom server entry: per-request CSP nonce
│   │   ├── security-headers.ts  # Nonce and Content-Security-Policy helpers
│   │   └── security-headers.test.ts
│   ├── vite.config.ts           # Start, Nitro, React plugins; dev /api proxy; test config
│   ├── eslint.config.js
│   ├── tsconfig.json
│   ├── Dockerfile               # Targets: dev, build, prod (multi-stage)
│   ├── package.json
│   └── package-lock.json
├── deploy/
│   └── Caddyfile                # Production reverse proxy: TLS, /api routing, security headers
├── .github/workflows/ci.yml     # Lint, test, build
├── compose.yml                  # Base services (PostgreSQL)
├── compose.dev.yml              # Development overlay: bind mounts, hot reload, exposed ports
├── compose.prod.yml             # Production overlay: built images, proxy, no source mounts
├── Makefile                     # Shortcuts for every common task
├── .env.example                 # Documented environment variables (copy to .env)
├── SPEC.md                      # Specification: every decision and its reasoning
├── tasks/                       # Implementation plan and task log
├── .nvmrc                       # Node version for nvm (`nvm use`)
├── .editorconfig
└── .gitignore
```

---

## Prerequisites

**For the Docker workflow (recommended):**
- Docker Desktop or Docker Engine with the Compose v2 plugin (`docker compose version`)
- `make` (preinstalled on macOS and most Linux distributions)

**For running without Docker, and for `make lint`, `make typecheck`, and `make test`:**
- Python 3.14 or newer and [uv](https://docs.astral.sh/uv/getting-started/installation/)
- Node.js 26 or newer and npm. With nvm, run `nvm install 26 && nvm alias default 26`.
- A running PostgreSQL instance, or just the `db` service from Compose (see below)

---

## Quick start (Docker)

```bash
cp .env.example .env
make dev
```

Once the containers are up:

| What | URL |
|---|---|
| Frontend (TanStack Start dev server, SSR) | http://localhost:3000 |
| Backend API | http://localhost:8000/api/health |
| Interactive API docs (Swagger UI) | http://localhost:8000/api/docs |
| PostgreSQL | `localhost:5432` (user, password, and database from `.env`) |

The browser talks only to the frontend origin. The dev server proxies `/api` requests to the backend, so no CORS configuration is needed in development.

The lockfiles (`backend/uv.lock` and `frontend/package-lock.json`) are committed. The Docker builds and CI install from them with `uv sync --frozen` and `npm ci`.

Stop the stack with `make dev-down`. Named volumes keep the database data between runs. The backend `.venv` and frontend `node_modules` also live in named volumes; each container re-syncs them against `uv.lock` / `package-lock.json` on start, so new dependencies are picked up by a restart, without `down -v`. To wipe the database, run `docker compose -f compose.yml -f compose.dev.yml down -v`.

---

## Running without Docker

Use this when you want the fastest feedback loop and your editor's debugger.

```bash
# Terminal 1: database only (Docker)
docker compose -f compose.yml -f compose.dev.yml up -d db   # the dev overlay publishes port 5432

# Terminal 2: backend on the host
cd backend
uv sync                       # creates .venv and installs dependencies
uv run uvicorn app.main:app --reload --port 8000

# Terminal 3: frontend on the host
cd frontend
npm install
BACKEND_URL=http://localhost:8000 npm run dev
```

The `make backend-local` and `make frontend-local` targets run the same commands. The backend reads the root `.env` (resolved from `app/config.py`, not from the working directory) and builds `DATABASE_URL` from `POSTGRES_*` with host `localhost`, so it uses the same credentials as the `db` container without extra setup.

---

## Configuration

Configuration comes from environment variables and the root `.env` file. The backend reads both through `app/config.py` (real environment variables win), and Docker Compose reads `.env` for interpolation.

| Variable | Default | Used by | Description |
|---|---|---|---|
| `POSTGRES_USER` | `app` | Compose, backend | Database user |
| `POSTGRES_PASSWORD` | `app` | Compose, backend | Database password. **Must be changed for production.** Production Compose refuses to start without it. |
| `POSTGRES_DB` | `app` | Compose, backend | Database name |
| `DATABASE_URL` | Built from `POSTGRES_*` and `POSTGRES_HOST`/`POSTGRES_PORT` (`localhost:5432`) | Backend | SQLAlchemy connection URL. Set it to override the built value. Compose sets it explicitly for the backend container (host `db`). |
| `APP_ENV` | `development` | Backend | `development` or `production`. In production, API docs are disabled. |
| `CORS_ORIGINS` | `["http://localhost:3000"]` | Backend | JSON list of allowed origins. Only needed when the frontend is served from a different origin. Same-origin deployments can leave it as is. |
| `BACKEND_URL` | `http://localhost:8000` (`http://backend:8000` in Compose) | Frontend server (dev and **prod**) | Where the dev proxy sends `/api`, and where SSR loaders call FastAPI. Server-only: it is never included in the browser bundle. |
| `DOMAIN` | `localhost` | Caddy (production) | Public domain. Caddy obtains a TLS certificate for it automatically. |

Rules to follow:

- Never commit `.env`. Commit `.env.example` and keep it up to date.
- Add every new setting to `Settings` in `backend/app/config.py` with a type and a default, so it's validated at startup.
- Do not put secrets in Dockerfiles or in the frontend bundle. `process.env` is only available on the server. Anything in `VITE_*` variables, or anything a browser-side module imports, is public.

---

## Day-to-day commands

Run `make help` for the full list.

| Command | What it does |
|---|---|
| `make dev` | Build and start the development stack in the foreground |
| `make dev-down` | Stop the development stack |
| `make dev-logs` | Follow logs for all development services |
| `make db-shell` | Open `psql` in the database container |
| `make test` | Run backend and frontend tests |
| `make test-backend` / `make test-frontend` | Run one side only |
| `make lint` | Ruff and ESLint/Prettier checks, without changing files |
| `make format` | Apply Ruff and Prettier formatting |
| `make typecheck` | mypy for the backend, `tsc` for the frontend |
| `make build-prod` | Build the production images |
| `make up-prod` / `make down-prod` | Start or stop the production-like stack (needs `.env`) |

Adding a backend dependency:

```bash
cd backend
uv add some-package            # runtime dependency
uv add --dev some-package      # development-only dependency
```

Adding a frontend dependency:

```bash
cd frontend
npm install some-package
npm install -D some-package    # development-only dependency
```

When you run these in Docker, the `backend-venv` and `frontend-node-modules` named volumes keep the installed packages out of your host folder. After adding a dependency, rebuild with `make dev` (or `docker compose ... up --build`). The `--build` flag is needed for the lockfile change to take effect in the image.

---

## Architecture

### Request flow

```
Dev:   Browser ──► TanStack Start dev server :3000 ──► page: SSR (loaders call FastAPI directly)
                                                   └─► /api/*: proxied ──► FastAPI :8000 ──► PostgreSQL :5432

Prod:  Browser ──► Caddy :443 ──► /api/* ──────────────────────────────► FastAPI :8000 ──► PostgreSQL
                              └─► everything else ──► Node SSR server :3000
                                                      └─ loaders ──────► FastAPI :8000 (internal network)
```

Both environments serve the frontend and API from one origin, so the browser never makes cross-origin requests. This keeps cookies simple (`SameSite=Lax` works) and avoids CORS for the common case.

**One Node process per environment.** In dev it's the Vite dev server, which also does SSR. In production it's the Nitro server, which also serves the hashed `/assets/*` files. Nothing else runs in front of it or next to it: no nginx, no `vite preview`, no Express wrapper, no PM2. Caddy (written in Go) is the only proxy. To handle more load, add container replicas.

### Backend

- `app/main.py` exposes `create_app()`. It builds the app, registers middleware and routes, and returns it. The module-level `app` is what Uvicorn loads. The factory pattern makes it easy to create a configured app in tests.
- `app/config.py` defines `Settings`. Use `get_settings()` wherever configuration is needed. It is cached, so the environment is read once.
- `app/db.py` provides `get_engine()`, which creates the SQLAlchemy engine lazily. `pool_pre_ping=True` discards dead connections, which matters after database restarts.
- Health probes are split in two. `/api/health` only checks that the process responds, so an orchestrator won't restart the container just because the database is slow. `/api/ready` also checks the database, so traffic is only routed to instances that can serve requests.
- FastAPI owns **all** business logic and data access. The Node server renders HTML and nothing else.

### Frontend

- `src/routes/` holds file-based routes. `__root.tsx` renders the whole HTML document (`<html>`, `<head>` via `HeadContent`, scripts via `Scripts`) and the shared layout. Each other file is one route. The Start plugin generates `routeTree.gen.ts` from this folder. The file is committed, so `tsc` and CI work without running the dev server first.
- **Page data comes from route `loader`s, not `useEffect`.** A loader runs on the server during SSR, so its data is in the HTML, and in the browser on client-side navigation. Components read it with `Route.useLoaderData()`.
- `src/api/` holds typed functions that call the backend. Keep `fetch` calls here rather than in components, so they're easy to test and change.
- `src/components/` holds shared UI. Component styles use CSS Modules (`*.module.css`).
- `src/router.tsx` exports `getRouter()`. Start calls it once per request on the server and once in the browser.
- `src/server.ts` is the custom server entry. It wraps Start's handler to add a per-request CSP nonce (see [Production deployment](#security-headers)).
- The `@/` alias points to `src/`. It's configured in `tsconfig.json` and resolved by Vite's built-in `resolve.tsconfigPaths`.

### Docker targets

Each Dockerfile is multi-stage, and Compose picks the target. Dev images are tagged `:dev` and prod images `:latest`, so the two stacks never run each other's image.

| Service | Target | Contents | Used by |
|---|---|---|---|
| backend | `dev` | Full dependency set (including dev tools), source mounted | `compose.dev.yml` |
| backend | `prod` | Production dependencies only, the `app/` package, non-root user, healthcheck | `compose.prod.yml` |
| frontend | `dev` | Vite dev server with SSR and HMR, started directly with `node` (not `npm run`, which would add a second Node process) | `compose.dev.yml` |
| frontend | `build` | Builds the SSR server and client assets into `.output/` (intermediate stage) | Consumed by `prod` |
| frontend | `prod` | `node:26-alpine`, only `.output/` (no `node_modules`), runs as the non-root `node` user, healthcheck | `compose.prod.yml` |

---

## How SSR talks to FastAPI

During SSR there is no browser origin, so a relative URL like `/api/health` has nothing to resolve against. `src/api/health.ts` picks the base URL for where the code is running:

```ts
export function apiBaseUrl(): string {
  return import.meta.env.SSR ? (process.env.BACKEND_URL ?? 'http://localhost:8000') : ''
}
```

- **On the server** (SSR loaders), requests go straight to `BACKEND_URL`, which is `http://backend:8000` on the Compose network. They skip Caddy and TLS.
- **In the browser** (client-side navigation), requests go to the same-origin `/api/...`. Caddy routes them in production, and the dev proxy routes them in development.
- `import.meta.env.SSR` is replaced at build time, so the server branch, including `process.env.BACKEND_URL`, is removed from the client bundle.

Loaders handle failures where they make sense. The home page renders `unreachable` instead of an error page when the backend is down:

```tsx
export const Route = createFileRoute('/')({
  loader: () => fetchHealth().catch(() => ({ status: 'unreachable' })),
  component: HomePage,
})
```

**When you add authentication:** SSR requests come from the Node server, not from the browser, so they don't carry the user's cookies automatically. The server must forward the incoming request's cookies to FastAPI. That is the main design task of the auth feature (see [Roadmap](#roadmap-and-known-gaps)).

---

## API reference

| Method | Path | Description | Response |
|---|---|---|---|
| GET | `/api/health` | Liveness: the process is serving requests | `200 {"status": "ok"}` |
| GET | `/api/ready` | Readiness: the database is reachable | `200 {"status": "ready"}` or `503 {"status": "unavailable"}` |
| GET | `/api/docs` | Swagger UI (development only) | HTML |
| GET | `/api/openapi.json` | OpenAPI schema (development only) | JSON |

Add endpoints in `main.py` for now. As the API grows, move them into routers (`APIRouter`) in separate modules and include them in `create_app()`.

---

## Testing

**Backend** (pytest, with FastAPI's `TestClient`):

```bash
cd backend && uv run pytest
```

Tests live in `backend/tests/`. Use `monkeypatch` to replace external dependencies such as the database, as the readiness tests do.

**Frontend** (Vitest, jsdom):

```bash
cd frontend && npm test          # run once
cd frontend && npm run test:watch
```

Tests sit next to the code they cover and must match `src/**/*.test.ts`. Don't put tests inside `src/routes/`, because the route generator scans that folder. Use `vi.stubGlobal('fetch', ...)` to fake HTTP calls and `vi.stubEnv(...)` to simulate SSR (`SSR`) or server environment variables, as `src/api/health.test.ts` does.

Component tests (React Testing Library) and browser-level end-to-end tests are not included yet. Add them when you need them. For E2E, run [Playwright](https://playwright.dev) against the Compose stack.

---

## Code quality

| Check | Backend | Frontend |
|---|---|---|
| Lint | `uv run ruff check .` | `npm run lint` (ESLint, zero warnings allowed) |
| Format | `uv run ruff format --check .` | `npm run format:check` (Prettier) |
| Types | `uv run mypy` (strict) | `npm run typecheck` (`tsc`) |

Run `make lint typecheck test` before every commit. CI runs the same checks.

The `react-refresh/only-export-components` rule is turned off only for `src/routes/**`. Route files export a `Route` object next to their components by design. TanStack Start's automatic code splitting moves each route component into its own module, which is the module that Fast Refresh updates.

Consider adding [pre-commit](https://pre-commit.com) hooks later so these run automatically on `git commit`.

---

## Production deployment

### Server runbook (command line)

This walks through a fresh Ubuntu 22.04 or 24.04 server. The package commands are Ubuntu-specific; the Docker and project commands are the same on any Linux distribution. Run everything as a user with `sudo` rights.

**1. Update the system and install basic tools**

```bash
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y ca-certificates curl git make openssl dnsutils
```

**2. Install Docker Engine and the Compose plugin**

Use Docker's official apt repository:

```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"
```

Log out and back in so the group change applies, then confirm:

```bash
docker compose version
docker run --rm hello-world
```

**3. Open the firewall**

```bash
sudo ufw allow OpenSSH        # first, so you don't lock yourself out
sudo ufw allow 80/tcp         # HTTP: Caddy redirects to HTTPS and answers certificate challenges
sudo ufw allow 443/tcp        # HTTPS
sudo ufw enable
sudo ufw status
```

Only ports 80 and 443 are published. PostgreSQL, the backend, and the frontend are reachable only inside the Docker network.

**4. Point your domain at the server**

Create an `A` record (and `AAAA` for IPv6) for your domain that points to the server's public IP. Wait for DNS to propagate, then check:

```bash
dig +short app.example.com
```

The output must be the server's public IP before you start the stack. Otherwise Caddy cannot obtain a TLS certificate.

**5. Get the code**

```bash
sudo mkdir -p /opt/react-python-boilerplate
sudo chown "$USER":"$USER" /opt/react-python-boilerplate
git clone https://github.com/<your-account>/react-python-boilerplate.git /opt/react-python-boilerplate
cd /opt/react-python-boilerplate
```

**6. Create the production environment file**

```bash
cp .env.example .env
chmod 600 .env                # only your user can read the secrets
openssl rand -hex 24          # copy this output for POSTGRES_PASSWORD
nano .env
```

Set these values:

| Key | Value |
|---|---|
| `POSTGRES_PASSWORD` | The generated value. Use hex output, not base64: the password is embedded in `DATABASE_URL`, and characters such as `/` or `+` break that URL. |
| `DOMAIN` | Your public domain, for example `app.example.com` |
| `APP_ENV` | `production` |

Leave `CORS_ORIGINS` at its default: the browser talks to the same origin through Caddy, so CORS is not used. `BACKEND_URL` is set in `compose.prod.yml` and doesn't belong in `.env`.

**7. Build and start the stack**

```bash
docker compose -f compose.yml -f compose.prod.yml build
docker compose -f compose.yml -f compose.prod.yml up -d
```

To avoid retyping the file list, add this to your shell profile and run `source ~/.bashrc`:

```bash
alias dc='docker compose -f compose.yml -f compose.prod.yml'
```

The examples below use `dc`. With `make` installed, `make build-prod` and `make up-prod` do the same thing.

**8. Verify the deployment**

```bash
dc ps                          # backend, frontend, and db should show "healthy" after about 30 seconds
dc logs -f proxy               # watch for certificate issuance; press Ctrl+C to exit
curl -fsS https://app.example.com/api/health   # expected: {"status":"ok"}
curl -fsS https://app.example.com/api/ready    # expected: {"status":"ready"}
curl -fsS https://app.example.com/ | grep api-status   # server-rendered: ...>ok</strong>
```

Then open `https://app.example.com` in a browser.

**9. Make the stack survive reboots**

The services use `restart: unless-stopped` and Docker is enabled at boot, so the stack comes back after a reboot. Confirm it:

```bash
sudo reboot
# after reconnecting:
dc ps
```

**10. Database migrations**

Migrations are not set up in this template yet. Once Alembic is added (see [Extending the boilerplate](#extending-the-boilerplate)), run them as an explicit step after each deploy:

```bash
dc exec backend alembic upgrade head
```

#### Updating a running deployment

```bash
cd /opt/react-python-boilerplate
git pull
dc build
dc up -d                       # recreates only the containers whose images changed
docker image prune -f          # remove old, unused images
```

The database volume is preserved across updates.

#### Backing up the database

Create a compressed dump:

```bash
mkdir -p ~/backups
dc exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > ~/backups/app-$(date +%F-%H%M).sql.gz
```

Run it daily from cron (`crontab -e`). Escape `%` as `\%` inside crontab:

```cron
0 3 * * * cd /opt/react-python-boilerplate && docker compose -f compose.yml -f compose.prod.yml exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > ~/backups/app-$(date +\%F-\%H\%M).sql.gz
```

Test restores regularly. To restore a dump into the running database:

```bash
gunzip -c ~/backups/app-YYYY-MM-DD-HHMM.sql.gz | dc exec -T db sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"'
```

Copy the backups off the server too. A backup on the same disk does not protect you from disk failure.

#### Stopping and viewing logs

```bash
dc logs -f backend             # follow one service's logs
dc stop                        # pause all services
dc start                       # resume them
dc down                        # remove containers, keep data
```

**Never run `dc down -v` on the server.** The `-v` flag deletes the `db-data` volume and the database with it.

#### Troubleshooting the server

| Symptom | Fix |
|---|---|
| `permission denied while trying to connect to the Docker daemon socket` | Log out and back in after `usermod -aG docker`, or run `newgrp docker`. |
| `Set POSTGRES_PASSWORD in .env` | The `.env` file is missing, or `POSTGRES_PASSWORD` is empty. |
| Backend stays unhealthy, or `/api/ready` returns 503 with password authentication errors in the logs | The database volume was created with an older password. Changing `POSTGRES_PASSWORD` later has no effect on existing data. Either run `ALTER USER` inside the database to match, or back up, remove the volume, and start again. |
| Caddy cannot obtain a certificate | Check `dig +short your-domain`, confirm ports 80 and 443 are open (`sudo ufw status`), and read `dc logs proxy`. Let's Encrypt rate-limits repeated failures, so fix DNS before retrying. |
| Something else is using port 80 or 443 | Find it with `sudo ss -tlnp \| grep -E ':(80\|443) '` and stop it, for example a system nginx or Apache service. |
| `docker compose` is not found | Install the `docker-compose-plugin` package (step 2). The standalone `docker-compose` binary is not used here. |

### What `compose.prod.yml` runs

| Service | Image | Notes |
|---|---|---|
| `backend` | Built from `backend/` (`prod` target) | Runs as UID 10001, two Uvicorn workers, healthcheck on `/api/health` |
| `frontend` | Built from `frontend/` (`prod` target) | One Node SSR process (Nitro) on port 3000, runs as the `node` user, healthcheck on `/`, `BACKEND_URL=http://backend:8000` |
| `proxy` | `caddy:2-alpine` | Ports 80 and 443. Routes `/api/*` to the backend and everything else to the frontend. Adds the static security headers. |
| `db` | `postgres:16-alpine` | Not exposed to the internet |

Only the proxy publishes ports. The backend and frontend use `expose`, so they are reachable only inside the Compose network.

`compose.prod.yml` sets its own project name, `react-python-boilerplate-prod`. Production therefore has its own containers, network, and volumes (for example `react-python-boilerplate-prod_db-data`), separate from the dev stack's, and both stacks can run on one machine at the same time. Postgres only applies `POSTGRES_PASSWORD` when it creates a volume, so sharing one between dev and prod would leave one of them unable to log in.

### Steps

1. **Prepare the server.** Install Docker and Compose. Open ports 80 and 443 in the firewall. Point your domain's DNS A/AAAA record at the server.
2. **Create `.env`** from `.env.example`. Set a strong `POSTGRES_PASSWORD` and your `DOMAIN`. Keep `APP_ENV=production`.
3. **Build and start:**
   ```bash
   make build-prod
   make up-prod
   ```
4. **Run migrations** (once a migration tool is added, see [Roadmap](#roadmap-and-known-gaps)).
5. **Verify:** `curl -f https://your-domain/api/ready`.

### Security headers

Two components set the headers:

| Header | Set by | Why there |
|---|---|---|
| `Content-Security-Policy` (HTML pages) | The Node SSR server, `frontend/src/server.ts` | The policy contains a **fresh nonce for each response**, and only the process that renders the page knows it. |
| `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, removal of `Server` | Caddy, `deploy/Caddyfile` | Static values that should apply to every response, including `/api`. |

The CSP allows inline scripts only when they carry the request's nonce. TanStack Start adds that nonce to its hydration scripts, its module script, and its stylesheet links. The router reads it through `ssr.nonce` in `src/router.tsx`, and the browser reads it from `<meta property="csp-nonce">`. So the policy needs **no `'unsafe-inline'`**. If you add third-party scripts, styles, fonts, or API origins, update `contentSecurityPolicy()` in `frontend/src/security-headers.ts`. The CSP is not sent by the dev server, because Vite injects its own inline scripts for HMR.

### Operational notes

- **Secrets:** pass them through `.env` on the server, or better, through your platform's secret manager. Never bake them into an image.
- **Backups:** the database lives in the `db-data` volume. Schedule `pg_dump` backups, and test restoring them.
- **Logs:** Compose keeps container logs with the default driver. Forward them to your logging system in production.
- **Updates:** rebuild with `make build-prod`, then `make up-prod`. Compose recreates only the containers whose images changed.
- **Scaling:** increase `--workers` in the backend Dockerfile, or run multiple backend replicas behind the proxy. Scale the frontend with more container replicas, not more processes per container. Stateful features (sessions, rate limiting) then need a shared store, which is one reason to add Redis later.
- **Caching:** the Node server serves `/assets/*` (hashed file names) with `Cache-Control: public, max-age=31536000, immutable`. HTML is rendered per request and isn't cached.

---

## CI

`.github/workflows/ci.yml` runs on pushes to `main` and on every pull request:

1. **backend:** `uv sync --frozen`, Ruff lint and format check, mypy, pytest
2. **frontend:** `npm ci`, ESLint, Prettier check, `tsc`, Vitest, production build (Node 26)
3. **docker:** builds both `prod` images (runs only after the first two pass)

CI uses the committed `uv.lock` and `package-lock.json`. The uv version in CI (`0.13.10`) matches the backend Dockerfile, so both can read the lockfile format.

---

## Extending the boilerplate

The template is kept bare on purpose. Add features one at a time, each as its own change. The recommended order is in [Roadmap](#roadmap-and-known-gaps).

### Add a backend endpoint with a typed model

```python
# backend/app/schemas.py
from pydantic import BaseModel

class Item(BaseModel):
    id: int
    name: str
```

```python
# backend/app/routers/items.py
from fastapi import APIRouter

from app.schemas import Item

router = APIRouter(prefix="/api/items", tags=["items"])

@router.get("", response_model=list[Item])
def list_items() -> list[Item]:
    return [Item(id=1, name="example")]
```

Register it in `create_app()` with `app.include_router(items.router)`, then write a test in `backend/tests/`.

### Add a frontend page

1. Put API calls in `frontend/src/api/items.ts`, using `apiBaseUrl()` from `@/api/health` (or move it into a shared `src/api/client.ts` once there are several modules), with types that match the backend's models. Add `items.test.ts` next to it.
2. Create `frontend/src/routes/items.tsx`. The file path is the URL, so this serves `/items`:
   ```tsx
   import { createFileRoute } from '@tanstack/react-router'
   import { fetchItems } from '@/api/items'

   export const Route = createFileRoute('/items')({
     loader: () => fetchItems(),
     component: ItemsPage,
   })

   function ItemsPage() {
     const items = Route.useLoaderData()
     return <ul>{items.map((item) => <li key={item.id}>{item.name}</li>)}</ul>
   }
   ```
3. Run `npm run dev` (or `npm run build`), and the route tree regenerates. Link to the page with `<Link to="/items">`. The path is type-checked.

### Database migrations (Alembic)

The template connects to PostgreSQL but doesn't define tables yet. To add migrations:

```bash
cd backend
uv add alembic
uv run alembic init migrations
```

Point `migrations/env.py` at `get_settings().database_url` and at your SQLAlchemy `Base.metadata`. Run `uv run alembic revision --autogenerate -m "message"` and `uv run alembic upgrade head`. Inside Docker, run the same commands with `docker compose -f compose.yml -f compose.dev.yml exec backend alembic upgrade head`. In production, run `alembic upgrade head` as an explicit deploy step, not on container start.

### Add authentication

Use server-side sessions issued by FastAPI, with `HttpOnly`, `Secure`, `SameSite=Lax` cookies. They're simpler and safer than JWTs in `localStorage`, and they work with SSR. With SSR there's one extra step: loaders that run on the server must **forward the incoming request's `Cookie` header** to FastAPI, for example through request middleware or a server function that reads the request headers. Protect routes with `beforeLoad` and `redirect()`. Plan this in its own spec.

### Add TanStack Query

When pages need caching, background refetching, or mutations, add `@tanstack/react-query` together with its TanStack Router SSR integration. Prefetch in the loader, and the server's query cache is sent to the browser and reused there. Keep the plain `fetchX` functions in `src/api/` as the query functions.

### Add Zustand for client state

```bash
cd frontend && npm install zustand
```

Use it only for client-only state that several components share, such as UI preferences or multi-step forms. Server data belongs in loaders, or in TanStack Query once it's added.

### Generate a typed API client from OpenAPI

FastAPI serves its schema at `/api/openapi.json`. Generate TypeScript types from it instead of writing them by hand:

```bash
cd frontend
npx openapi-typescript http://localhost:8000/api/openapi.json -o src/api/schema.d.ts
```

Running this in CI and failing on a diff keeps frontend and backend in sync.

### Add Redis later

Add a `redis` service to `compose.yml`, a `REDIS_URL` setting, and a client library (for example `redis` in Python). Use it for caching, rate limiting, or a worker queue. Keep it out of the template until a feature needs it.

---

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| `npm ci` fails, or `node -v` shows an older version | Node 26 is required. With nvm, run `nvm install` then `nvm use` in the repo root (reads `.nvmrc`). |
| `/api/ready` returns 503 | The database is not reachable, or its volume was created with a different `POSTGRES_PASSWORD` (Postgres keeps the password from the volume's first start). Check `docker compose ps` and the backend logs. Confirm `DATABASE_URL` matches `POSTGRES_*`. Dev and prod use separate volumes, but each one keeps its first password. |
| The page shows "unreachable" for the backend | SSR couldn't reach FastAPI at `BACKEND_URL`. Check the backend logs (`make dev-logs`), and confirm `BACKEND_URL` is set for the frontend container. |
| `/api/...` on port 3000 returns the app's "Not Found" page in dev | The dev proxy isn't active. It's configured as Nitro's `devProxy` with the key `'/api/**'` in `vite.config.ts`. Vite's own `server.proxy` doesn't work here, because Nitro handles requests first. |
| Browser console shows CSP violations in production | A script or style is missing the nonce, or comes from another origin. Update `contentSecurityPolicy()` in `frontend/src/security-headers.ts`. Don't add `'unsafe-inline'`. |
| TypeScript can't find `./routeTree.gen` | Run `npm run dev` or `npm run build` once to generate it, then commit it. |
| Port 3000, 5432, or 8000 already in use | Stop the other process, or change the host port in `compose.dev.yml`. |
| Changes to dependencies are not picked up | Rebuild with `docker compose -f compose.yml -f compose.dev.yml up --build`, or delete the `backend-venv` and `frontend-node-modules` volumes. |
| Production Compose fails with "Set POSTGRES_PASSWORD" | Add `POSTGRES_PASSWORD` to `.env`. This is intentional, so the default password can't reach production. |
| Caddy cannot get a certificate | `DOMAIN` must resolve to the server, and ports 80 and 443 must be reachable from the internet. Check `docker compose logs proxy`. |
| Hot reload is slow on macOS or Windows | Bind mounts are slower than native file systems. Consider running the frontend on the host with `make frontend-local`. |
| Interactive API docs are missing | Expected when `APP_ENV=production`. |

---

## Differences from the Vue boilerplate

The backend, database, Compose layout, Makefile targets, CI jobs, and `.env` contract match `vue-python-boilerplate`. The table lists what differs and why. [SPEC.md](SPEC.md) has the full reasoning and the alternatives that were rejected.

| Area | Vue boilerplate | This repo | Why |
|---|---|---|---|
| Rendering | Client-side SPA | **Server-side rendering** (TanStack Start) | SSR was required. The first response is complete HTML that includes the data. |
| Frontend runtime in prod | Static files on nginx | **One Node process** (Nitro) | SSR needs a running server. nginx is removed rather than kept in front of Node. |
| Router | Vue Router 4 | **TanStack Router**, file-based | Type-safe routes and loaders, and it's Start's own router |
| Data loading | `fetch` in `onMounted` | **Route loaders** | Loaders run on the server during SSR, so `useEffect` fetching can't fill the HTML. Effects are also discouraged for fetching by the React docs. |
| API base URL | Always relative `/api` | Relative in the browser, **`BACKEND_URL` during SSR** | The server has no browser origin. Internal calls skip Caddy and TLS. |
| Security headers | All in nginx; CSP allows `style-src 'unsafe-inline'` | **Static headers in Caddy, CSP with a per-request nonce** from Node; no `'unsafe-inline'` | A nonce must be unique per response, so only the renderer can set it |
| Asset caching | nginx `location /assets/` | **Nitro** (built in) | No duplicate rule in Caddy |
| Dev proxy | Vite `server.proxy` | **Nitro `devProxy`** (`/api/**`) | Nitro's dev handler runs before Vite's proxy |
| Ports | 5173 (dev), 8080 (nginx) | **3000** in dev and prod | One port for the SSR server everywhere |
| Component styles | `<style scoped>` | **CSS Modules** | React's zero-dependency equivalent |
| Type checking | `vue-tsc` | **`tsc`** | No single-file components |
| Lint plugins | `eslint-plugin-vue` | **`react-hooks`, `react-refresh`** | Rules of Hooks enforcement and Fast Refresh safety |
| Tests location | `src/__tests__/*.spec.ts` | **Next to the code**, `*.test.ts` | React and Vite convention; `routes/` stays free of non-route files |
| Versions | Node 22, Python 3.12, uv 0.5.11 | **Node 26, Python 3.14, uv 0.13.10** | Latest stable versions. The newer uv is needed to read the lockfile format. |
| Lockfiles | Not committed | **Committed** | Docker and CI install with `npm ci` and `uv sync --frozen`, which require them |
| Prod project name | Same as dev (shared containers and `db-data` volume) | **`react-python-boilerplate-prod`** | Prod gets its own database volume, so the first stack's password can't lock out the other |
| Image tags | Dev and prod both resolve to `:latest` | **Dev `:dev`, prod `:latest`** | Otherwise a dev container can run the prod image, or `make up-prod` can run a dev image |
| pytest config | No `pythonpath` | **`pythonpath = ["."]`** | Without it, the tests can't import `app` (a bug in the Vue template) |

---

## Roadmap and known gaps

This is a starting point, not a finished product. Features are added one at a time. Recommended order:

1. **TanStack Query** with the router's SSR integration (prefetch in loaders, dehydrate on the server, reuse in the browser).
2. **Authentication:** FastAPI sessions, cookie forwarding from SSR loaders, `beforeLoad` route guards. Write a separate spec first.
3. **OpenAPI-generated API types** from FastAPI.
4. **Zustand**, when real client-only shared state appears.
5. **React Compiler** (`babel-plugin-react-compiler`) for automatic memoization.
6. **Error and not-found components** (`defaultErrorComponent`, `notFoundComponent`) and `@tanstack/eslint-plugin-router`.
7. **Component tests** with React Testing Library and MSW, and `eslint-plugin-jsx-a11y`.

Known gaps:

- **Nitro 3 is a release candidate.** TanStack Start needs it for the Node server output, and npm's `latest` tag is a 3.0 release candidate. Update it when 3.0 is stable.
- **No migrations.** Add Alembic when the first table is needed (see [Extending](#extending-the-boilerplate)).
- **No end-to-end tests.** Add Playwright against the Compose stack.
- **Container image pins are version-specific but not digest-pinned.** Pin image digests for reproducible production builds.
- **No pre-commit hooks or dependency update automation.** Consider pre-commit and Dependabot or Renovate.
- **Error reporting and metrics are not wired up.** Add Sentry or OpenTelemetry when you deploy.
- **The Caddy configuration is minimal.** Add rate limits, custom error pages, or additional routes as needed.

---

## License

Add a license file (for example MIT) before publishing this repository.
