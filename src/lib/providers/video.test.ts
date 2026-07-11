import { describe, expect, it } from 'vitest'
import {
  buildBigModelVideoRequest,
  buildVolcengineVideoRequest,
  buildWanVideoRequest,
  normalizeVideoCreateResponse,
  normalizeVideoStatusResponse,
  validateVideoRequest,
} from './video'
import type { VideoGenerationRequest } from './types'

const input: VideoGenerationRequest = {
  provider: 'wan',
  model: 'wan2.6-i2v-flash',
  prompt: '主体轻微呼吸，镜头缓慢推进，不要换脸',
  imageUrl: 'https://example.com/first-frame.png',
  durationSeconds: 5,
  resolution: '720p',
  aspectRatio: '9:16',
  hasAudio: false,
  referenceKind: 'generated',
}

describe('video provider request builders', () => {
  it('explicitly disables Wan audio so the estimate matches billing', () => {
    expect(buildWanVideoRequest(input)).toEqual({
      model: 'wan2.6-i2v-flash',
      input: {
        prompt: '主体轻微呼吸，镜头缓慢推进，不要换脸',
        img_url: 'https://example.com/first-frame.png',
      },
      parameters: {
        resolution: '720P',
        prompt_extend: true,
        duration: 5,
        audio: false,
        watermark: false,
      },
    })
  })

  it('uses a first-frame content item for Seedance', () => {
    expect(
      buildVolcengineVideoRequest({
        ...input,
        provider: 'volcengine',
        model: 'doubao-seedance-1-5-pro',
      })
    ).toEqual({
      model: 'doubao-seedance-1-5-pro',
      content: [
        { type: 'text', text: input.prompt },
        {
          type: 'image_url',
          image_url: { url: input.imageUrl },
          role: 'first_frame',
        },
      ],
      resolution: '720p',
      ratio: '9:16',
      duration: 5,
      generate_audio: false,
      watermark: false,
    })
  })

  it('allows CogVideoX-3 to receive a base64 first frame', () => {
    expect(
      buildBigModelVideoRequest({
        ...input,
        provider: 'bigmodel',
        model: 'cogvideox-3',
        imageUrl: 'data:image/png;base64,AAAA',
      })
    ).toMatchObject({
      model: 'cogvideox-3',
      image_url: 'data:image/png;base64,AAAA',
      quality: 'speed',
      with_audio: false,
      size: '720x1280',
      fps: 30,
      duration: 5,
    })
  })
})

describe('video response normalization', () => {
  it('extracts task identifiers from provider-specific create responses', () => {
    expect(normalizeVideoCreateResponse({ output: { task_id: 'wan-1' } })).toBe('wan-1')
    expect(normalizeVideoCreateResponse({ id: 'seedance-1' })).toBe('seedance-1')
  })

  it('normalizes pending, succeeded and failed task responses', () => {
    expect(
      normalizeVideoStatusResponse({ output: { task_status: 'RUNNING' } })
    ).toEqual({ state: 'PENDING' })
    expect(
      normalizeVideoStatusResponse({
        status: 'succeeded',
        content: { video_url: 'https://example.com/video.mp4' },
        usage: { total_price: 0.86 },
      })
    ).toEqual({
      state: 'SUCCEEDED',
      videoUrl: 'https://example.com/video.mp4',
      actualCostCny: 0.86,
    })
    expect(normalizeVideoStatusResponse({ status: 'failed', error: 'blocked' })).toEqual({
      state: 'FAILED',
      error: 'blocked',
    })
  })

  it('rejects non-HTTPS URLs in successful provider responses', () => {
    expect(
      normalizeVideoStatusResponse({
        status: 'succeeded',
        video_url: 'javascript:alert(document.domain)',
      })
    ).toEqual({
      state: 'FAILED',
      error: '视频 Provider 返回了不安全的成片地址',
    })
  })
})

describe('video request validation', () => {
  it('rejects data URLs for providers whose official API requires a public URL', () => {
    expect(
      validateVideoRequest({ ...input, imageUrl: 'data:image/png;base64,AAAA' })
    ).toContain('Wan 图生视频需要可公开访问的 HTTPS 首帧 URL')
    expect(
      validateVideoRequest({
        ...input,
        provider: 'bigmodel',
        model: 'cogvideox-3',
        imageUrl: 'data:image/png;base64,AAAA',
      })
    ).not.toContain('CogVideoX-3 图生视频需要可公开访问的 HTTPS 首帧 URL')
  })

  it('caps inline first-frame payloads before creating a video task', () => {
    expect(
      validateVideoRequest({
        ...input,
        provider: 'bigmodel',
        model: 'cogvideox-3',
        imageUrl: `data:image/png;base64,${'A'.repeat(14_000_000)}`,
      })
    ).toContain('视频首帧不能超过 10 MB')
  })
})
