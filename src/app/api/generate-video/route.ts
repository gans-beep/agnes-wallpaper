import { NextRequest, NextResponse } from 'next/server'
import {
  createProviderVideoTask,
  getProviderVideoTaskStatus,
} from '@/lib/providers/video'
import type {
  ProviderCredentials,
  ProviderId,
  VideoGenerationRequest,
} from '@/lib/providers/types'
import { sanitizeProviderError } from '@/lib/security/errors'

export const runtime = 'nodejs'
export const maxDuration = 60

const VIDEO_PROVIDERS: ProviderId[] = ['wan', 'volcengine', 'bigmodel', 'agnes']

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { error: '请求体必须是 JSON 对象', code: 'INVALID_JSON' },
      { status: 400 }
    )
  }
  if (!VIDEO_PROVIDERS.includes(body.provider as ProviderId)) {
    return NextResponse.json(
      { error: '不支持的视频 Provider', code: 'VALIDATION_ERROR' },
      { status: 422 }
    )
  }

  const provider = body.provider as ProviderId
  const credentials: ProviderCredentials = {
    apiKey:
      typeof body.credentials?.apiKey === 'string'
        ? body.credentials.apiKey
        : '',
    baseURL:
      typeof body.credentials?.baseURL === 'string'
        ? body.credentials.baseURL
        : undefined,
    statusBaseURL:
      typeof body.credentials?.statusBaseURL === 'string'
        ? body.credentials.statusBaseURL
        : undefined,
  }

  try {
    if (body.action === 'status') {
      if (typeof body.taskId !== 'string' || !body.taskId) {
        return NextResponse.json(
          { error: '缺少 taskId', code: 'VALIDATION_ERROR' },
          { status: 422 }
        )
      }
      return NextResponse.json(
        await getProviderVideoTaskStatus(provider, body.taskId, credentials)
      )
    }

    const input: VideoGenerationRequest = {
      provider,
      model: typeof body.model === 'string' ? body.model : '',
      prompt: typeof body.prompt === 'string' ? body.prompt : '',
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : '',
      durationSeconds:
        typeof body.durationSeconds === 'number' ? body.durationSeconds : 5,
      resolution:
        body.resolution === '480p' || body.resolution === '1080p'
          ? body.resolution
          : '720p',
      aspectRatio:
        body.aspectRatio === '16:9' || body.aspectRatio === '1:1'
          ? body.aspectRatio
          : '9:16',
      hasAudio: body.hasAudio === true,
      referenceKind:
        body.referenceKind === 'realPerson' || body.referenceKind === 'anime'
          ? body.referenceKind
          : 'generated',
    }
    return NextResponse.json(await createProviderVideoTask(input, credentials))
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizeProviderError(error, credentials.apiKey),
        code: 'PROVIDER_ERROR',
        context: { provider, model: body.model },
      },
      { status: 502 }
    )
  }
}
