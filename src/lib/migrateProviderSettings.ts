import {
  DEFAULT_PROVIDER_SETTINGS,
  type StudioProviderSettings,
} from './providerSettings'

export function migrateLegacyProviderSettings({
  agnesApiKey,
  imageProviderJson,
}: {
  agnesApiKey: string | null
  imageProviderJson: string | null
}): StudioProviderSettings | null {
  const agnesKey = agnesApiKey?.trim() || ''
  let custom: Record<string, unknown> | null = null
  try {
    const parsed = imageProviderJson ? JSON.parse(imageProviderJson) : null
    custom = parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    custom = null
  }

  const hasCustom =
    typeof custom?.baseURL === 'string' &&
    typeof custom?.apiKey === 'string' &&
    !!custom.baseURL.trim() &&
    !!custom.apiKey.trim()
  if (!agnesKey && !hasCustom) return null

  return {
    ...DEFAULT_PROVIDER_SETTINGS,
    imageProvider: hasCustom ? 'openai' : 'agnes',
    imageModel:
      hasCustom && typeof custom?.model === 'string'
        ? custom.model || 'gpt-image-1'
        : 'agnes-image-2.1-flash',
    imageApiKey: hasCustom ? String(custom?.apiKey).trim() : agnesKey,
    imageBaseURL: hasCustom ? String(custom?.baseURL).trim().replace(/\/+$/, '') : '',
    videoProvider: 'agnes',
    videoModel: 'agnes-video-v2.0',
    videoApiKey: agnesKey,
  }
}
