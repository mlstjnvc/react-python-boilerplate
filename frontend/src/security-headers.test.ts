import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy, createNonce } from '@/security-headers'

describe('createNonce', () => {
  it('returns a different base64 value of 128 bits on every call', () => {
    const first = createNonce()

    expect(Buffer.from(first, 'base64')).toHaveLength(16)
    expect(createNonce()).not.toBe(first)
  })
})

describe('contentSecurityPolicy', () => {
  it('allows inline scripts only with the nonce, never unsafe-inline', () => {
    const policy = contentSecurityPolicy('abc123')

    expect(policy).toContain("script-src 'self' 'nonce-abc123'")
    expect(policy).not.toContain('unsafe-inline')
    expect(policy).toContain("frame-ancestors 'none'")
  })
})
