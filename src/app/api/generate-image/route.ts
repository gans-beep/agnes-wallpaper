import { NextRequest, NextResponse } from 'next/server'
import {
  generateImage,
  AGNES_BASE_URL,
  AGNES_IMAGE_MODEL,
  type ImageProvider,
} from '@/lib/agnes'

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
  const { prompt, apiKey, size, model, negativePrompt, quality, imageProvider } =
    await req.json()

  if (!prompt) {
    return NextResponse.json({ error: '缺少提示词' }, { status: 400 })
  }

  // 优先使用用户自定义的高质量图片接口（OpenAI 中转站）；否则回退到 Agnes
  let provider: ImageProvider
  if (imageProvider?.baseURL && imageProvider?.apiKey) {
    provider = {
      kind: imageProvider.kind || 'openai',
      baseURL: imageProvider.baseURL,
      apiKey: imageProvider.apiKey,
      model: imageProvider.model || 'gpt-image-1',
      sdSampler: imageProvider.sdSampler,
      sdSteps: imageProvider.sdSteps,
      sdCfgScale: imageProvider.sdCfgScale,
      sdCheckpoint: imageProvider.sdCheckpoint,
    }
  } else {
    if (!apiKey) {
      return NextResponse.json({ error: '请先配置 API Key' }, { status: 400 })
    }
    provider = {
      baseURL: AGNES_BASE_URL,
      apiKey,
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
          provider:
            provider.kind === 'sd-webui'
              ? 'sd-webui'
              : provider.baseURL === AGNES_BASE_URL
                ? 'agnes'
                : 'custom',
          model: provider.model,
          quality: quality || 'medium',
          size,
        },
      },
      { status: 500 }
    )
  }
}
