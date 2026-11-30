import handler, { createServerEntry } from '@tanstack/react-start/server-entry'
import { contentSecurityPolicy, createNonce } from '@/security-headers'

/**
 * Custom server entry: same as Start's default, plus a per-request CSP nonce.
 * The nonce goes into the request context (read by getRouter) and into the CSP header.
 * Other security headers are set by Caddy for every response.
 */
export default createServerEntry({
  async fetch(request) {
    const nonce = createNonce()
    const response = await handler.fetch(request, { context: { nonce } })

    // Only production HTML gets the CSP: the Vite dev server injects its own inline scripts for HMR.
    const isHtml = response.headers.get('content-type')?.includes('text/html')
    if (isHtml && process.env.NODE_ENV === 'production') {
      response.headers.set('Content-Security-Policy', contentSecurityPolicy(nonce))
    }
    return response
  },
})
