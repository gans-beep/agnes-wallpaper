import { describe, expect, it } from 'vitest'
import {
  estimateImageCost,
  estimateVideoCost,
  getVideoCapabilityIssues,
} from './catalog'

describe('provider cost estimates', () => {
  it('estimates four Wan 2.7 candidate images from the official per-image price', () => {
    expect(
      estimateImageCost({
        provider: 'wan',
        model: 'wan2.7-image',
        count: 4,
      })
    ).toEqual({ amountCny: 0.8, isEstimate: true, pricedAt: '2026-07-11' })
  })

  it('estimates a five-second Wan 2.6 Flash draft video', () => {
    expect(
      estimateVideoCost({
        provider: 'wan',
        model: 'wan2.6-i2v-flash',
        durationSeconds: 5,
        resolution: '720p',
        hasAudio: false,
      }).amountCny
    ).toBe(0.75)
  })

  it('uses official example prices for Seedance 1.5 Pro and CogVideoX-3', () => {
    expect(
      estimateVideoCost({
        provider: 'volcengine',
        model: 'doubao-seedance-1-5-pro',
        durationSeconds: 5,
        resolution: '720p',
        hasAudio: false,
      }).amountCny
    ).toBe(0.86)
    expect(
      estimateVideoCost({
        provider: 'bigmodel',
        model: 'cogvideox-3',
        durationSeconds: 5,
        resolution: '720p',
        hasAudio: false,
      }).amountCny
    ).toBe(1)
  })
})

describe('video provider capabilities', () => {
  it('warns before sending a real-person face reference to Seedance 2.0', () => {
    expect(
      getVideoCapabilityIssues({
        provider: 'volcengine',
        model: 'doubao-seedance-2-0',
        durationSeconds: 5,
        resolution: '720p',
        aspectRatio: '9:16',
        hasAudio: false,
        referenceKind: 'realPerson',
      })
    ).toContain('Seedance 2.0 不支持直接上传含真人人脸的参考素材')
  })

  it('rejects durations outside a model range', () => {
    expect(
      getVideoCapabilityIssues({
        provider: 'wan',
        model: 'wan2.6-i2v-flash',
        durationSeconds: 20,
        resolution: '720p',
        aspectRatio: '9:16',
        hasAudio: false,
        referenceKind: 'generated',
      })
    ).toContain('该模型仅支持 5–10 秒视频')
  })
})
