import { NextRequest, NextResponse } from 'next/server'
import {
  generateProviderImage,
  validateImageRequest,
} from '@/lib/providers/image'
import type {
  ImageGenerationRequest,
  ProviderCredentials,
  ProviderId,
} from '@/lib/providers/types'
import { sanitizeProviderError } from '@/lib/security/errors'

export const runtime = 'nodejs'
export const maxDuration = 300

const IMAGE_PROVIDERS: ProviderId[] = ['wan', 'volcengine', 'openai', 'agnes']

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { error: '请求体必须是 JSON 对象', code: 'INVALID_JSON' },
      { status: 400 }
    )
  }
  if (!IMAGE_PROVIDERS.includes(body.provider as ProviderId)) {
    return NextResponse.json(
      { error: '不支持的图片 Provider', code: 'VALIDATION_ERROR' },
      { status: 422 }
    )
  }

  const input: ImageGenerationRequest = {
    provider: body.provider as ProviderId,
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
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizeProviderError(error, credentials.apiKey),
        code: 'PROVIDER_ERROR',
        context: { provider: input.provider, model: input.model },
      },
      { status: 502 }
    )
  }
}
