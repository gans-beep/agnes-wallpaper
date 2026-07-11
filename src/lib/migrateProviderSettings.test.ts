import { describe, expect, it } from 'vitest'
import { migrateLegacyProviderSettings } from './migrateProviderSettings'

describe('migrateLegacyProviderSettings', () => {
  it('uses a legacy custom image provider and keeps Agnes for video', () => {
    expect(
      migrateLegacyProviderSettings({
        agnesApiKey: 'agnes-key',
        imageProviderJson: JSON.stringify({
          baseURL: 'https://relay.example.com/v1',
          apiKey: 'relay-key',
          model: 'flux-schnell',
        }),
      })
    ).toMatchObject({
      imageProvider: 'openai',
      imageModel: 'flux-schnell',
      imageApiKey: 'relay-key',
      imageBaseURL: 'https://relay.example.com/v1',
      videoProvider: 'agnes',
      videoModel: 'agnes-video-v2.0',
      videoApiKey: 'agnes-key',
    })
  })

  it('migrates an Agnes-only setup and ignores malformed provider JSON', () => {
    expect(
      migrateLegacyProviderSettings({
        agnesApiKey: 'agnes-key',
        imageProviderJson: '{broken',
      })
    ).toMatchObject({
      imageProvider: 'agnes',
      imageApiKey: 'agnes-key',
      videoProvider: 'agnes',
      videoApiKey: 'agnes-key',
    })
  })

  it('returns null when there is nothing to migrate', () => {
    expect(migrateLegacyProviderSettings({ agnesApiKey: '', imageProviderJson: null })).toBeNull()
  })
})
