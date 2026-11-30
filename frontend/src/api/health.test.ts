import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiBaseUrl, fetchHealth } from '@/api/health'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('apiBaseUrl', () => {
  it('is empty in the browser, so requests stay same-origin', () => {
    vi.stubEnv('SSR', false)
    vi.stubEnv('BACKEND_URL', 'http://backend:8000')

    expect(apiBaseUrl()).toBe('')
  })

  it('uses BACKEND_URL during server-side rendering', () => {
    vi.stubEnv('SSR', true)
    vi.stubEnv('BACKEND_URL', 'http://backend:8000')

    expect(apiBaseUrl()).toBe('http://backend:8000')
  })

  it('falls back to localhost during server-side rendering when BACKEND_URL is unset', () => {
    vi.stubEnv('SSR', true)
    vi.stubEnv('BACKEND_URL', undefined)

    expect(apiBaseUrl()).toBe('http://localhost:8000')
  })
})

describe('fetchHealth', () => {
  it('calls the health endpoint and returns the parsed body on 200', async () => {
    vi.stubEnv('SSR', true)
    vi.stubEnv('BACKEND_URL', 'http://backend:8000')
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchHealth()).resolves.toEqual({ status: 'ok' })
    expect(fetchMock).toHaveBeenCalledWith('http://backend:8000/api/health')
  })

  it('throws when the backend responds with an error status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))

    await expect(fetchHealth()).rejects.toThrow('status 503')
  })
})
