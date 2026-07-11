import { describe, expect, it } from 'vitest'
import {
  buildVolcengineImageRequest,
  buildWanImageRequest,
  normalizeImageResponse,
  validateImageRequest,
} from './image'
import type { ImageGenerationRequest } from './types'

const request: ImageGenerationRequest = {
  provider: 'wan',
  model: 'wan2.6-image',
  prompt: '电影级真人忍者，9:16 竖屏',
  size: '1024x1920',
  quality: 'draft',
  references: [
    {
      id: 'identity',
      role: 'identity',
      name: 'identity.png',
      dataUrl: 'data:image/png;base64,AAAA',
      kind: 'anime',
    },
    {
      id: 'scene',
      role: 'scene',
      name: 'scene.png',
      dataUrl: 'data:image/png;base64,BBBB',
      kind: 'anime',
    },
  ],
}

describe('image provider request builders', () => {
  it('keeps Wan reference images in their declared order after the text prompt', () => {
    expect(buildWanImageRequest(request)).toEqual({
      model: 'wan2.6-image',
      input: {
        messages: [
          {
            role: 'user',
            content: [
              { text: '电影级真人忍者，9:16 竖屏' },
              { image: 'data:image/png;base64,AAAA' },
              { image: 'data:image/png;base64,BBBB' },
            ],
          },
        ],
      },
      parameters: {
        prompt_extend: true,
        watermark: false,
        n: 1,
        enable_interleave: false,
        size: '1024*1920',
      },
    })
  })

  it('requests base64 from Seedream so expiring URLs are not required', () => {
    expect(
      buildVolcengineImageRequest({
        ...request,
        provider: 'volcengine',
        model: 'doubao-seedream-5-0-lite',
      })
    ).toMatchObject({
      model: 'doubao-seedream-5-0-lite',
      prompt: '电影级真人忍者，9:16 竖屏',
      image: ['data:image/png;base64,AAAA', 'data:image/png;base64,BBBB'],
      size: '2K',
      response_format: 'b64_json',
      watermark: false,
      sequential_image_generation: 'disabled',
    })
  })
})

describe('image provider response normalization', () => {
  it('normalizes Seedream b64_json and Wan message images', () => {
    expect(normalizeImageResponse({ data: [{ b64_json: 'CCCC' }] })).toBe(
      'data:image/png;base64,CCCC'
    )
    expect(
      normalizeImageResponse({
        output: {
          choices: [{ message: { content: [{ image: 'https://example.com/a.png' }] } }],
        },
      })
    ).toBe('https://example.com/a.png')
  })
})

describe('image request validation', () => {
  it('rejects oversized reference data and empty prompts at the boundary', () => {
    expect(validateImageRequest({ ...request, prompt: '' })).toContain('缺少图片提示词')
    expect(
      validateImageRequest({
        ...request,
        references: [{ ...request.references[0], dataUrl: `data:image/png;base64,${'A'.repeat(7_000_000)}` }],
      })
    ).toContain('单张参考图不能超过 5 MB')
  })

  it('treats malformed reference entries as validation errors', () => {
    expect(
      validateImageRequest({
        ...request,
        references: [null as unknown as ImageGenerationRequest['references'][number]],
      })
    ).toContain('参考图数据格式无效')
  })
})
