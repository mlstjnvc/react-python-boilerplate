export interface HealthResponse {
  status: string
}

/**
 * Base URL for API requests.
 * - Browser: empty, so requests go to the same-origin /api (Caddy in production, the Vite proxy in dev).
 * - Server-side rendering: there is no browser origin, so call FastAPI directly over the internal network.
 * `import.meta.env.SSR` is replaced at build time, so the server branch is removed from the client bundle.
 */
export function apiBaseUrl(): string {
  return import.meta.env.SSR ? (process.env.BACKEND_URL ?? 'http://localhost:8000') : ''
}

/** Calls the backend liveness endpoint. */
export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(`${apiBaseUrl()}/api/health`)
  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`)
  }
  return (await response.json()) as HealthResponse
}
