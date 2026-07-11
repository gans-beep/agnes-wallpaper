import type { ProviderId } from './providers/types'

function providerLabel(provider: ProviderId, baseURL: string): string {
  try {
    return new URL(baseURL).hostname
  } catch {
    return provider === 'openai' ? '自定义 OpenAI-compatible 接口' : provider
  }
}

export function describeImageGenerationError({
  message,
  provider,
  model,
  baseURL,
}: {
  message: string
  provider: ProviderId
  model: string
  baseURL: string
}): string {
  const label = providerLabel(provider, baseURL)
  if (/额度不足|余额不足|insufficient[_\s-]?quota|insufficient[_\s-]?balance/i.test(message)) {
    return `已调用 ${label} 的 ${model}，但该平台账户额度不足。请在 ${label} 充值或更换有余额的 Key。`
  }
  return `${label} 的 ${model} 请求失败：${message.slice(0, 180)}`
}
