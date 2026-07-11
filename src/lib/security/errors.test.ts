import { describe, expect, it } from 'vitest'
import { sanitizeProviderError } from './errors'

describe('sanitizeProviderError', () => {
  it('redacts the active API key and bearer credentials', () => {
    const apiKey = 'test-api-key-sensitive-value'
    const error = new Error(
      `upstream rejected ${apiKey}; Authorization: Bearer another-secret`
    )

    const message = sanitizeProviderError(error, apiKey)

    expect(message).not.toContain(apiKey)
    expect(message).not.toContain('another-secret')
    expect(message).toContain('[REDACTED]')
  })

  it('caps untrusted upstream errors', () => {
    expect(sanitizeProviderError(new Error('x'.repeat(600)), '')).toHaveLength(300)
  })
})
