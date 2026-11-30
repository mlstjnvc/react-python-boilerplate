/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'
import viteReact from '@vitejs/plugin-react'

// In Docker Compose the backend is reachable as http://backend:8000; on the host it is localhost.
const backendUrl = process.env.BACKEND_URL ?? 'http://localhost:8000'

export default defineConfig({
  // Resolves the "@/*" alias from tsconfig.json (built into Vite, no plugin needed).
  resolve: { tsconfigPaths: true },
  // Order matters: the React plugin must come after the Start plugin.
  plugins: [
    tanstackStart(),
    nitro({
      // Same-origin in development: browser requests to /api go to FastAPI, so no CORS setup is needed.
      // Nitro's dev server answers every request before Vite's own `server.proxy` runs, so the
      // proxy is configured here. It is dev-only; in production Caddy routes /api to FastAPI.
      devProxy: { '/api/**': { target: backendUrl, changeOrigin: true } },
    }),
    viteReact(),
  ],
  server: {
    host: true,
    port: 3000,
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
})
