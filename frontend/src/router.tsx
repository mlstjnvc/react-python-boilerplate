import { createRouter } from '@tanstack/react-router'
import { getGlobalStartContext } from '@tanstack/react-start'
import { routeTree } from './routeTree.gen'

/** Called by TanStack Start once per request on the server and once in the browser. */
export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    // Server: the per-request nonce from src/server.ts is added to Start's inline scripts.
    // Browser: undefined here; the router reads the nonce from <meta property="csp-nonce"> itself.
    ssr: { nonce: (getGlobalStartContext() as { nonce?: string } | undefined)?.nonce },
  })
}
