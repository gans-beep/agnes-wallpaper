import { NextRequest, NextResponse } from 'next/server'
import {
  generateImage,
  AGNES_BASE_URL,
  AGNES_IMAGE_MODEL,
  type ImageProvider,
} from '@/lib/agnes'
import { resolveAgnesKey, consumeQuota, getClientIp } from '@/lib/platform'
import {
  generateProviderImage,
  validateImageRequest,
} from '@/lib/providers/image'
import type {
  ImageGenerationRequest,
  ProviderCredentials,
} from '@/lib/providers/types'

export const runtime = 'nodejs'
export const maxDuration = 300

function imageErrorMessage(err: unknown): string {
  const e = err as { message?: string; status?: number; code?: string }
  const message = e.message || '未知错误'
  const timeoutLike =
    e.status === 408 ||
    e.status === 504 ||
    e.code === 'ETIMEDOUT' ||
    e.code === 'ECONNRESET' ||
    /timeout|timed out|超时|504|gateway/i.test(message)

  if (timeoutLike) {
    return [
      '图片生成超时：模型或中转站响应太慢。',
      '建议先把画质调到「标准」或「快速」，数量选 1；',
      '如果使用高清中转站，优先试 flux-schnell / flux.1-schnell，或确认 Base URL 以 /v1 结尾。',
    ].join('')
  }

  return message
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { error: '请求体必须是 JSON 对象', code: 'INVALID_JSON' },
      { status: 400 }
    )
  }

  // V1 统一 Provider 请求。旧页面请求继续走下方兼容分支，待 UI 迁移后删除。
  if (typeof body.provider === 'string') {
    const input: ImageGenerationRequest = {
      provider: body.provider,
      model: typeof body.model === 'string' ? body.model : '',
      prompt: typeof body.prompt === 'string' ? body.prompt : '',
      size: typeof body.size === 'string' ? body.size : '1024x1920',
      quality: body.quality === 'quality' ? 'quality' : 'draft',
      references: Array.isArray(body.references) ? body.references : [],
    }
    const issues = validateImageRequest(input)
    if (issues.length) {
      return NextResponse.json(
        { error: issues.join('；'), code: 'VALIDATION_ERROR', details: issues },
        { status: 422 }
      )
    }

    const credentials: ProviderCredentials = {
      apiKey:
        typeof body.credentials?.apiKey === 'string'
          ? body.credentials.apiKey
          : '',
      baseURL:
        typeof body.credentials?.baseURL === 'string'
          ? body.credentials.baseURL
          : undefined,
    }
    try {
      return NextResponse.json(await generateProviderImage(input, credentials))
    } catch (err) {
      return NextResponse.json(
        {
          error: imageErrorMessage(err),
          code: 'PROVIDER_ERROR',
          context: { provider: input.provider, model: input.model },
        },
        { status: 502 }
      )
    }
  }

  const { prompt, apiKey, size, model, negativePrompt, quality, imageProvider } =
    body

  if (!prompt) {
    return NextResponse.json({ error: '缺少提示词' }, { status: 400 })
  }

  // 优先使用用户自定义的高质量图片接口（OpenAI 中转站）；否则回退到 Agnes
  let provider: ImageProvider
  if (imageProvider?.baseURL && imageProvider?.apiKey) {
    provider = {
      baseURL: imageProvider.baseURL,
      apiKey: imageProvider.apiKey,
      model: imageProvider.model || 'gpt-image-1',
    }
  } else {
    const { key, isPlatform } = resolveAgnesKey(apiKey)
    if (!key) {
      return NextResponse.json({ error: '请先配置 API Key' }, { status: 400 })
    }
    if (isPlatform) {
      const limited = consumeQuota(getClientIp(req), 'image')
      if (limited) return NextResponse.json({ error: limited }, { status: 429 })
    }
    provider = {
      baseURL: AGNES_BASE_URL,
      apiKey: key,
      model: model || AGNES_IMAGE_MODEL,
    }
  }

  try {
    const imageUrl = await generateImage(prompt, provider, { size, negativePrompt, quality })
    return NextResponse.json({ imageUrl })
  } catch (err) {
    return NextResponse.json(
      {
        error: `图片生成失败: ${imageErrorMessage(err)}`,
        context: {
          provider: provider.baseURL === AGNES_BASE_URL ? 'agnes' : 'custom',
          model: provider.model,
          quality: quality || 'medium',
          size,
        },
      },
      { status: 500 }
    )
  }
}
