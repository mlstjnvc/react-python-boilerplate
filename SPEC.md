# Spec: React + Python Boilerplate

Status: **Draft v3, awaiting review (2026-11-30)** · Reference implementation: `../vue-python-boilerplate` (commit `e4d7f3b`, read-only)

Changelog:
- v1: React SPA with a full set of libraries.
- v2: bare SPA with parity only.
- v3: **TanStack Start (SSR) + TanStack Router**, for apps that live behind a login.

## Objective

Build `react-python-boilerplate`: a **server-side rendered React 19 app on TanStack Start** with the same **FastAPI + PostgreSQL** backend as `vue-python-boilerplate`. It runs in two modes:

- **Local development:** `make dev` starts Postgres, the API with hot reload, and the Start dev server (SSR + HMR).
- **Production:** non-root containers behind Caddy (TLS). The frontend container is a **Node SSR server**, not static nginx.

**Target apps:** apps that live **behind a login** (dashboards, SaaS, internal tools). SSR is required, so the first page load arrives as fully rendered HTML that already contains its data. The app never shows a spinner and then fills in.

**Scope: a bare structure.** Only what's needed to run the stack and prove SSR works end to end. Additional libraries and features are added **one at a time later** (see [Deferred](#deferred-add-one-by-one-later)).

**Guiding rule:**
- **Same as the Vue repo:** the backend, the database, the `.env` contract, the Makefile targets, CI structure, and the README outline.
- **Changes where SSR requires it:** frontend runtime, frontend container, Caddy upstream, and where security headers live.
- **React equivalents** for everything else.

Every choice is listed under [Decisions](#decisions) with its reasoning.

### User-visible behavior

- `GET /` returns **server-rendered HTML** containing the header ("React + FastAPI Boilerplate") and `Backend status: ok`. The HTML already holds `ok`, so the page shows it with JavaScript disabled.
  - This is a deliberate change from the Vue repo, which renders `checking...` first and fetches in the browser.
  - If the backend is down, the page renders `Backend status: unreachable`. It doesn't show an error page.
- After hydration, client-side navigation works with no full page reload. Only one route exists today, so there is nothing to navigate to yet.
- `GET /api/health` → `200 {"status":"ok"}`.
- `GET /api/ready` → `200 {"status":"ready"}` or `503 {"status":"unavailable"}`.
- `/api/docs` is available outside production only.

---

## Decisions

Status codes used in the tables:
- **P**: identical to the Vue repo.
- **E**: the React equivalent of something in the Vue repo.
- **S**: changed because SSR requires it.
- **R**: you requested it.

### Architecture

| # | Decision | Code | Reasoning | Rejected |
|---|---|---|---|---|
| A1 | **TanStack Start 1.x** as the React framework | R/S | You required SSR together with TanStack Router. Start is TanStack Router's own SSR framework: the same router, plus SSR, streaming, and server functions. It reached 1.0 stable in Oct 2026. It's Vite-based, so the dev tooling stays the same as in the Vue repo. | **Next.js:** a different router, with React Server Components as the main model. It overlaps FastAPI more, and moving away from it later costs more. **React Router framework mode:** weaker type safety than TanStack Router. **Vite SPA + TanStack Router:** no SSR. |
| A2 | **FastAPI stays the only API and owns all business logic.** The Start server renders HTML and calls FastAPI. It has no database access and no domain logic. | S | This avoids two backends that compete. Python models, validation, and auth stay in one place. The Node layer is a renderer and nothing more. Server functions are allowed later only for frontend concerns, such as cookie forwarding. | Start server functions talking to Postgres directly: logic would be split across two languages. |
| A3 | **Two API base URLs.** The browser calls same-origin `/api/...`. During SSR, the server calls `BACKEND_URL` directly (`http://backend:8000` in Compose). `fetchHealth` picks the base with Vite's built-in `import.meta.env.SSR`. | S | During SSR there is no browser origin, so a relative `/api` URL can't resolve. Calling the backend over the internal network skips Caddy and TLS, which saves a network hop. `import.meta.env.SSR` is statically replaced at build time, so the server-only branch is tree-shaken out of the client bundle. | Routing SSR fetches through Caddy (`https://DOMAIN/api`): slower, and depends on TLS/DNS from inside the container. `createIsomorphicFn`: a valid alternative. Not chosen because the plain Vite flag is simpler, and it can be revisited. |
| A4 | **Security headers are split between two places.** **Caddy** sets the static headers on every response (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and removes `Server`). The **SSR server** (`src/server.ts`) sets the **CSP with a per-request nonce** on production HTML. There is **no `'unsafe-inline'`**: Start's inline hydration scripts, its module script and its stylesheet links all carry the nonce (`router.ssr.nonce`, and the browser reads `<meta property="csp-nonce">`). | S | nginx is gone (I2). A nonce must be unique per response, and only the process that renders the HTML knows it, so a static Caddy header can't carry it. Static headers stay in Caddy so they also cover `/api`. The CSP is skipped in dev because Vite injects its own inline HMR scripts. | Allowing `'unsafe-inline'` scripts in Caddy: it would defeat the purpose of the CSP. |
| A5 | **Dev port 3000** (Start's default) instead of Vite's 5173 | S | The SSR server listens on 3000 in both dev and prod, so Compose, Caddy, and docs refer to one port. `.env.example`'s `CORS_ORIGINS` changes to match. | 5173: the Vue repo's port, but it would differ from prod. |

### Frontend

| # | Decision | Code | Reasoning | Rejected |
|---|---|---|---|---|
| F1 | **React 19.x** | E | The current major, which TanStack Start 1.x targets. | — |
| F2 | **TanStack Router, file-based routing:** `src/routes/__root.tsx` (document shell + layout) and `src/routes/index.tsx`. `routeTree.gen.ts` is generated by Start's Vite plugin and committed. | R | File-based routing is Start's default. It code-splits per route automatically and generates fully typed route paths and params. The generated tree is committed so `tsc` and CI work without running the dev server first. That follows TanStack's guidance. | Code-based routes: more boilerplate and no automatic code splitting. |
| F3 | **Data via a route `loader`, not `useEffect`.** `/` has `loader: () => fetchHealth().catch(() => ({ status: 'unreachable' }))`. The component reads it with `Route.useLoaderData()`. | S | Loaders run on the server during SSR, so the data is in the HTML. On client navigation they run in the browser. This is the only way to get data into SSR output, and it removes the Effect-based fetch and its StrictMode cleanup problem. It needs no new dependency, because loaders are built into the router. | `useEffect`: never runs on the server, so SSR would render `checking...`. TanStack Query: deferred, added later on top of loaders. |
| F4 | **`<StrictMode>`** in the root document | E | React's recommended default, and it costs nothing. | — |
| F5 | **CSS Modules** for component styles | E | Replaces Vue's `<style scoped>`. Vite has them built in (zero dependencies), and they work with SSR: Start collects route CSS into `<link>` tags, so there's no flash of unstyled content. | Tailwind, CSS-in-JS: new dependencies. CSS-in-JS also needs SSR style extraction. |
| F6 | **TypeScript strict, `"jsx": "react-jsx"`**, `@/*` → `src/*` alias. `tsconfig` follows the official Start template. | E | Same strictness as the Vue repo. Following the framework's own template means its type generation and the Vite plugin work as documented. | Vite SPA split configs: the Start template defines its own layout. |
| F7 | **Folders:** `src/routes/` (routes only), `src/api/` (fetch functions), `src/components/` (shared UI), `src/router.tsx` (router factory, as Start requires) | E | `routes/` is required by file-based routing. Keeping non-route modules outside it stops the generator from treating them as routes. | Putting helpers in `routes/` with `-` prefixes: confusing. |
| F8 | **Tests sit next to the code they cover** (`src/api/health.test.ts`) | E | React/Vite convention. No tests go inside `routes/`, because the route generator scans that folder. | `__tests__/`. |
| F9 | **Node 26 LTS** (Docker `node:26-alpine`, CI, `engines: >=26`) | R | The latest stable LTS line, Active LTS since Oct 2026. Start's SSR server also runs on this version in production. | — |
| F10 | **npm, with `package-lock.json` committed** | P | Same as the Vue repo. Docker and CI require the lockfile. | — |

### Quality tooling

| # | Decision | Code | Reasoning |
|---|---|---|---|
| Q1 | **ESLint 10 flat config:** `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` (on everywhere, but **off for `src/routes/**`**), `globals`. `routeTree.gen.ts` is ignored. | E | Replaces `eslint-plugin-vue`. Route files export a `Route` object next to their components by design. TanStack Start's automatic code splitting moves each route component into its own module, and Fast Refresh updates that module, so the rule only produces false positives there (seen in T4). `allowExportNames: ['Route']` doesn't help, because rule v0.5 still flags the non-exported components in the same file. The generated file isn't hand-written, so it isn't linted. |
| Q2 | **Prettier**, same config as the Vue repo; `routeTree.gen.ts` is in `.prettierignore` | P | Same formatting. |
| Q3 | **Vitest + jsdom**. Tests cover `fetchHealth`: 200 response, 503 response, and the base URL choice for SSR and the browser. | P+S | Same tool as the Vue repo, plus one test for the new SSR base-URL logic (A3). |

### Infrastructure

| # | Decision | Code | Reasoning |
|---|---|---|---|
| I1 | **Backend copied** (names changed). `uv.lock` committed. `CORS_ORIGINS` default becomes `http://localhost:3000`. **Approved deviations:** (a) **Python 3.14** in `requires-python`, the Ruff target and both Docker stages, the latest stable release, consistent with Node 26. (b) **uv 0.13.10** in the Dockerfile and CI, because older uv can't read the `revision = 5` lockfile. (c) **`pythonpath = ["."]`** in the pytest config, a fix for a bug inherited from the Vue repo: without it, the tests can't import the `app` package. | P+R | No dependency on the frontend framework. The deviations were approved on 2026-11-30. |
| I2 | **Frontend Dockerfile:** `dev` target runs `node node_modules/vite/bin/vite.js dev` directly (not `npm run dev`, which would add a second Node process; SSR + HMR). `build` target runs `vite build`. `prod` target is `node:26-alpine` that copies only the self-contained `.output/`, runs as the non-root `node` user, sets `NODE_ENV=production`, exposes 3000, and runs `node .output/server/index.mjs` with a `HEALTHCHECK`. **`nginx.conf` is deleted.** | S | SSR needs a running Node process, so a static nginx container can't serve the app. Nitro bundles the server's dependencies into `.output/`, so the runtime image needs no `node_modules`. That keeps it small and reduces the attack surface. Running as non-root matches the backend image. |
| I3 | **Caddyfile:** `/api/*` → `backend:8000`; everything else → `frontend:3000`; plus the static security headers (A4). There is **no** asset cache rule: Nitro already serves `/assets/*` with `Cache-Control: public, max-age=31536000, immutable`, and a Caddy rule duplicated that header (seen in T5). | S | The routing works the same way, but the frontend upstream changes, and only the duties Nitro doesn't already cover move into Caddy. |
| I4 | **Compose:** dev images are tagged **`:dev`** (`react-python-boilerplate-{backend,frontend}:dev`), separate from prod's `:latest`. Without this, Compose's default dev image name equals the prod tag, so a dev container can run the prod image (found in T6) or `make up-prod` can run a dev image. The Vue repo has the same collision. The frontend service exposes 3000. `BACKEND_URL=http://backend:8000` is set in **both** dev and prod, because the SSR server needs it. | S | In the Vue repo, `BACKEND_URL` only configured the dev proxy. Here the server also needs it at runtime. |
| I5 | **`/api` dev proxy via Nitro's `devProxy`** (`'/api/**'` → `BACKEND_URL`) instead of Vite's `server.proxy` | P+S | Browser-side calls stay same-origin in dev, so no CORS is needed. Nitro's dev middleware answers every request before Vite's `server.proxy` runs, so `server.proxy` never fired (Start's 404 page came back; found in T5). Nitro route keys are exact matches, so the key needs the `/**` wildcard. |
| I6 | **Makefile and CI:** same targets and jobs. Typecheck is `tsc --noEmit`. Node 26. | P | Same commands as the Vue repo. |
| I7 | **README:** same outline, plus "Differences from the Vue boilerplate" and "How SSR talks to FastAPI" | P | Docs line up with the Vue repo, and the README explains the parts that are new. |
| I8 | **Local `git init`**, no remote | R | Confirmed. |
| I10 | **Separate Compose project for prod:** `compose.prod.yml` sets `name: react-python-boilerplate-prod`, so prod gets its own containers, network and volumes (`react-python-boilerplate-prod_db-data`). | R | Dev and prod used to share `db-data`, and Postgres keeps the password from whichever stack created the volume first, so the other stack's backend failed `/api/ready`. Setting the name in the overlay file (the last file's `name` wins) means `make up-prod`, the README's `dc` alias and raw `docker compose` commands all use it, with no `-p` flag to forget. It also lets dev and prod run side by side (different host ports). Verified: dev on its `app` volume and prod with a different random password are both `ready`, running at the same time. |
| I9 | **Exactly one Node process in each environment:** in dev, the Vite dev server (it does SSR itself); in prod, the Nitro server. No nginx, `vite preview`, Express or `serve` wrapper in front of it or next to it. Caddy (written in Go) is the only proxy. The Nitro server serves hashed `/assets/*` itself. To scale, add container replicas rather than adding a process manager inside the container. | R | Avoids duplicate Node servers. One process per container gives Docker a single process to health-check, restart and log. |

---

## Tech Stack

The package list is the **minimum required by the official TanStack Start 1.x template**, plus the tooling below. It is confirmed against the current Start docs in T3, and the result is written back here. Any package beyond the template's minimum requires your approval.

- **dependencies:** `react`, `react-dom`, `@tanstack/react-router`, `@tanstack/react-start`
- **devDependencies:**
  - Build: `vite`, `@vitejs/plugin-react`, `nitro` (Node server output, as the Start docs require)
  - Types: `typescript`, `@types/react`, `@types/react-dom`, `@types/node`
  - Tests: `vitest`, `jsdom`
  - Lint and format: `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`, `prettier`
  - Possibly `vite-tsconfig-paths`, only if the Start template still needs it for the `@` alias
- **Confirmed in T3 (2026-11-30)** against the TanStack Start build-from-scratch and hosting docs. The list matches the template minimum, `vite-tsconfig-paths` is **not** needed (Vite's built-in `resolve.tsconfigPaths`), and nothing was added beyond this list. Resolved versions: react / react-dom 19.3.1, @tanstack/react-start 1.170.0 (start-server-core 1.169.45, patched for CVE-2026-102989, where the fix is ≥ 1.169.39), @tanstack/react-router 1.170.46, vite 8.4.0, @vitejs/plugin-react 6.3.0, **nitro 3.0.261103-rc** (npm's `latest` tag is a release candidate; the Start docs require `nitro` and call its Vite plugin "under active development"), typescript 6.0.3, vitest 5.1.2, jsdom 31, eslint 10.16 (+ @eslint/js 10), typescript-eslint 8.74, eslint-plugin-react-hooks 7.1.1, eslint-plugin-react-refresh 0.5.8, globals 17, prettier 3.10, @types/node 26.
- **Backend:** same as the Vue repo, except Python 3.14 and uv 0.13.10 (see I1)
- **Infrastructure:** Docker, Compose, Postgres 16, Caddy 2, GitHub Actions, Node 26 LTS

## Commands

```
make dev / dev-down / dev-logs / db-shell
make test        # pytest + vitest
make lint        # ruff + eslint --max-warnings 0 + prettier --check
make typecheck   # mypy + tsc --noEmit
make format
make build-prod / up-prod / down-prod / backend-local / frontend-local
```

`frontend/package.json` scripts:

| Script | Runs |
|---|---|
| `dev` | `vite dev --host 0.0.0.0 --port 3000` |
| `build` | `vite build && tsc --noEmit` |
| `start` | `node .output/server/index.mjs` |
| `typecheck` | `tsc --noEmit` |
| `test` | `vitest run` |
| `test:watch` | `vitest` |
| `lint` | `eslint . --max-warnings 0` |
| `format` | `prettier --write .` |
| `format:check` | `prettier --check .` |

## Project Structure

```
react-python-boilerplate/
├── SPEC.md · tasks/plan.md · tasks/todo.md
├── backend/                         # copy of the Vue repo's backend + uv.lock
├── frontend/
│   ├── src/
│   │   ├── server.ts                # custom server entry: per-request nonce + CSP header
│   │   ├── security-headers.ts      # createNonce(), contentSecurityPolicy() (+ .test.ts)
│   │   ├── router.tsx               # getRouter(): createRouter({ routeTree, ssr: { nonce } })
│   │   ├── routeTree.gen.ts         # generated, committed
│   │   ├── routes/
│   │   │   ├── __root.tsx           # <html> shell, HeadContent/Scripts, layout header, <Outlet/>
│   │   │   └── index.tsx            # loader → fetchHealth; HomePage component
│   │   ├── api/health.ts            # fetchHealth(); SSR vs browser base URL
│   │   ├── api/health.test.ts
│   │   └── components/
│   │       ├── AppShell.tsx         # header + <main>
│   │       └── AppShell.module.css
│   ├── vite.config.ts               # tanstackStart(), nitro(), react(), /api proxy, vitest
│   ├── tsconfig.json · eslint.config.js · .prettierrc.json · .prettierignore
│   ├── Dockerfile                   # dev / build / prod (node, non-root)
│   └── package.json · package-lock.json · .gitignore · .dockerignore
├── deploy/Caddyfile                 # + security headers, asset caching
├── compose.yml · compose.dev.yml · compose.prod.yml
├── Makefile · .env.example · .editorconfig · .gitignore
├── .github/workflows/ci.yml
└── README.md
```

## Code Style

Prettier settings: no semicolons, single quotes, width 100, trailing commas.

- Components: `PascalCase.tsx`, named exports.
- Route files: export `Route` only.
- API functions: named `fetchX`.

```ts
// src/api/health.ts
export interface HealthResponse {
  status: string
}

/** Browser: same-origin /api via Caddy or the Vite proxy. SSR: direct to FastAPI over the internal network. */
export function apiBaseUrl(): string {
  return import.meta.env.SSR ? (process.env.BACKEND_URL ?? 'http://localhost:8000') : ''
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(`${apiBaseUrl()}/api/health`)
  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`)
  }
  return (await response.json()) as HealthResponse
}
```

```tsx
// src/routes/index.tsx
import { createFileRoute } from '@tanstack/react-router'
import { fetchHealth } from '@/api/health'

export const Route = createFileRoute('/')({
  loader: () => fetchHealth().catch(() => ({ status: 'unreachable' })),
  component: HomePage,
})

function HomePage() {
  const { status } = Route.useLoaderData()
  return (
    <section>
      <h1>Hello</h1>
      <p>
        Backend status: <strong data-testid="api-status">{status}</strong>
      </p>
    </section>
  )
}
```

## Testing Strategy

| Level | Tool | Covers |
|---|---|---|
| Backend | pytest (copied) | health and ready endpoints |
| Frontend unit | Vitest | `fetchHealth`: 200 → parsed body; 503 → throws; `apiBaseUrl()` returns `''` in the browser and `BACKEND_URL` when `import.meta.env.SSR` is true (via `vi.stubEnv`) |
| SSR smoke | `curl` in the verification steps | the raw HTML of `/` contains `Backend status: <strong ...>ok` |
| Build | `tsc`, `vite build`, `docker build --target prod` | in CI |

Component and E2E tests are deferred.

## Boundaries

**Always:**
- Keep backend and infrastructure files identical to the Vue repo, except for names and the S-coded changes listed above.
- Run `make lint typecheck test` before committing.
- Commit lockfiles and `routeTree.gen.ts`.

**Ask first:**
- Any package beyond the confirmed Tech Stack.
- Backend changes beyond renames.
- Giving the Start server any database or business logic.
- Creating a git remote or pushing.

**Never:**
- Modify `vue-python-boilerplate`.
- Commit `.env`.
- Fetch page data in `useEffect`; use loaders.
- Expose `BACKEND_URL` to the client bundle.

## Success Criteria

1. `make dev` on a clean machine (Docker only) serves `http://localhost:3000`. `curl -s localhost:3000 | grep 'api-status'` shows `ok` in the raw HTML. Editing `routes/index.tsx` hot-reloads.
2. With the backend stopped, `/` renders `unreachable` with HTTP 200, not an error page.
3. `make lint`, `make typecheck`, and `make test` pass with zero warnings.
4. The three CI-equivalent jobs pass locally (`uv sync --frozen`, `npm ci`, `docker build --target prod` for both images).
5. `make build-prod && make up-prod` with `DOMAIN=localhost`:
   - `https://localhost/` returns SSR HTML containing `ok`.
   - `/api/health` returns ok.
   - `/api/docs` returns 404.
   - The response headers include the CSP and the other security headers.
   - The browser console shows no CSP violations, and the page hydrates.
6. The prod frontend container runs as a non-root user and has no `node_modules` directory. `docker compose top frontend` shows exactly one `node` process, in both dev and prod.
7. `grep -r BACKEND_URL frontend/.output/public` finds nothing, so the variable isn't leaked to the client.
8. `package.json` matches the confirmed Tech Stack exactly.
9. `git -C ../vue-python-boilerplate status` is clean.

## Open Questions

1. ~~CSP vs. hydration~~ **Resolved in T5:** Start 1.x supports nonces (A4). No `'unsafe-inline'` is needed.
2. ~~Security advisory~~ **Resolved in T3:** we're on a patched version. search results mention a TanStack Start security advisory (CVE-2026-102989). In T3 I'll read it and pin a patched version.
3. ~~Shared database volume~~ **Fixed (2026-11-30, I10).** Original note, inherited from the Vue repo: dev and prod use the same Compose project name, so they share the `db-data` volume. Postgres only applies `POSTGRES_PASSWORD` when it first creates the volume. Whichever stack runs first sets the password, so the other stack's backend can't log in to the database, and `/api/ready` returns 503. Not changed here, to stay on par with the Vue repo. A fix (for example a separate project name or volume for prod) would apply to both repos.
4. **Image-tag collision (inherited from the Vue repo, fixed here):** see I4. The Vue repo should get the same `:dev` tags.

**Update 2026-11-30:** at your request, all three inherited bugs (I1c pytest `pythonpath`, I4 `:dev` image tags, I10 prod project name) were also fixed in `vue-python-boilerplate`, left uncommitted. The fixes were verified in a scratch copy and the test artifacts removed.

## Deferred (add one by one later)

1. **TanStack Query**, integrated with the router for SSR (prefetch in the loader, dehydrate/hydrate). This is the caching layer on top of F3.
2. **Auth.** Session cookies issued by FastAPI. The SSR loader must **forward the incoming request's cookies** to FastAPI, using a server function or request middleware. Protected routes use `beforeLoad` redirects. This has the most design work of all the deferred items, so it gets its own spec.
3. OpenAPI-generated API types from FastAPI
4. Zustand, when real client-only state appears
5. React Compiler
6. Error and not-found components (`defaultErrorComponent`, `notFoundComponent`), and `@tanstack/eslint-plugin-router`
7. Component tests (React Testing Library) and MSW. `eslint-plugin-jsx-a11y`.
8. Known gaps inherited from the Vue repo: migrations, E2E tests, digest-pinned images, pre-commit hooks, Dependabot, observability
