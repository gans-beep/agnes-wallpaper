const BEARER_CREDENTIAL = /(bearer\s+)[^\s,;]+/gi

export function sanitizeProviderError(error: unknown, apiKey: string): string {
  let message = error instanceof Error ? error.message : String(error)
  if (apiKey) message = message.split(apiKey).join('[REDACTED]')
  return message.replace(BEARER_CREDENTIAL, '$1[REDACTED]').slice(0, 300)
}
