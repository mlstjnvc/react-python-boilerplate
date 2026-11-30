# syntax=docker/dockerfile:1

# Shared base: Node with dependency manifests copied first for layer caching.
FROM node:26-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./

# ---------- development: Vite dev server with SSR and hot module replacement ----------
FROM base AS dev
# The lockfile hash is stored next to the installed packages, so a stale volume can be detected.
RUN npm ci && sha256sum package-lock.json > node_modules/.lock-hash
COPY . .
EXPOSE 3000
# node_modules lives in a named volume that outlives image rebuilds. On start, reinstall only if
# package-lock.json changed since the last install. Vite is then exec'd directly (not through
# `npm run`) so the container runs exactly one Node process.
CMD ["sh", "-c", "sha256sum -c -s node_modules/.lock-hash 2>/dev/null || { npm ci && sha256sum package-lock.json > node_modules/.lock-hash; } && exec node node_modules/vite/bin/vite.js dev --host 0.0.0.0 --port 3000"]

# ---------- build the SSR server and client assets into .output/ ----------
FROM base AS build
RUN npm ci
COPY . .
RUN npm run build

# ---------- production: one non-root Node process, no node_modules ----------
FROM node:26-alpine AS prod
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
WORKDIR /app
# Nitro bundles the server's dependencies into .output/, so only that directory is needed.
COPY --from=build /app/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3000/').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", ".output/server/index.mjs"]
