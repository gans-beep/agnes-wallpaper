import { describe, expect, it } from 'vitest'
import { describeImageGenerationError } from './generationErrors'

describe('describeImageGenerationError', () => {
  it('identifies a custom Provider quota error without exposing the API key', () => {
    expect(
      describeImageGenerationError({
        message: '用户额度不足，剩余额度：¥0.00（request id: abc, Authorization: Bearer test-secret）',
        provider: 'openai',
        model: 'gpt-image-2',
        baseURL: 'https://heyroute.ai/v1',
      })
    ).toBe(
      '已调用 heyroute.ai 的 gpt-image-2，但该平台账户额度不足。请在 heyroute.ai 充值或更换有余额的 Key。'
    )
  })

  it('keeps ordinary provider errors concise and contextual', () => {
    expect(
      describeImageGenerationError({
        message: '模型不存在',
        provider: 'openai',
        model: 'gpt-image-2',
        baseURL: 'https://heyroute.ai/v1',
      })
    ).toBe('heyroute.ai 的 gpt-image-2 请求失败：模型不存在')
  })
})
