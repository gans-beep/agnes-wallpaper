import type { ProviderId } from './providers/types'

export interface StudioProviderSettings {
  imageProvider: ProviderId
  imageModel: string
  imageApiKey: string
  imageBaseURL: string
  videoProvider: ProviderId
  videoModel: string
  videoApiKey: string
  videoBaseURL: string
  videoStatusBaseURL: string
}

export const DEFAULT_PROVIDER_SETTINGS: StudioProviderSettings = {
  imageProvider: 'wan',
  imageModel: 'wan2.6-image',
  imageApiKey: '',
  imageBaseURL: '',
  videoProvider: 'bigmodel',
  videoModel: 'cogvideox-3',
  videoApiKey: '',
  videoBaseURL: '',
  videoStatusBaseURL: '',
}
