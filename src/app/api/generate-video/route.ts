import { NextRequest, NextResponse } from 'next/server'
import { createVideoTask, getVideoTaskStatus } from '@/lib/agnes'
import { resolveAgnesKey, consumeQuota, getClientIp } from '@/lib/platform'
import {
  createProviderVideoTask,
  getProviderVideoTaskStatus,
} from '@/lib/providers/video'
import type {
  ProviderCredentials,
  ProviderId,
  VideoGenerationRequest,
} from '@/lib/providers/types'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * 图生视频，两步式（避免 serverless 单请求挂 3 分钟）：
 * 1. { action: 'create', imageUrl, prompt } → { taskId }
 * 2. { action: 'status', taskId } → { videoUrl? }（未完成时 videoUrl 为空，前端隔 5 秒再查）
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { error: '请求体必须是 JSON 对象', code: 'INVALID_JSON' },
      { status: 400 }
    )
  }

  // V1 统一 Provider 请求；旧 Agnes 请求继续走下方兼容分支。
  if (typeof body.provider === 'string') {
    const allowedProviders: ProviderId[] = ['wan', 'volcengine', 'bigmodel', 'agnes']
    if (!allowedProviders.includes(body.provider as ProviderId)) {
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
    } catch (err) {
      return NextResponse.json(
        {
          error: (err as Error).message,
          code: 'PROVIDER_ERROR',
          context: { provider, model: body.model },
        },
        { status: 502 }
      )
    }
  }

  const { action, imageUrl, prompt, taskId, apiKey } = body

  const { key, isPlatform } = resolveAgnesKey(apiKey)
  if (!key) {
    return NextResponse.json({ error: '请先配置 API Key' }, { status: 400 })
  }

  try {
    if (action === 'status') {
      if (!taskId) {
        return NextResponse.json({ error: '缺少 taskId' }, { status: 400 })
      }
      const status = await getVideoTaskStatus(key, taskId)
      return NextResponse.json(
        status.state === 'done' ? { videoUrl: status.videoUrl } : { pending: true }
      )
    }

    // 默认 / action === 'create'
    if (!imageUrl) {
      return NextResponse.json({ error: '缺少图片 URL' }, { status: 400 })
    }
    if (isPlatform) {
      const limited = consumeQuota(getClientIp(req), 'video')
      if (limited) return NextResponse.json({ error: limited }, { status: 429 })
    }
    const newTaskId = await createVideoTask(key, imageUrl, prompt || '')
    return NextResponse.json({ taskId: newTaskId })
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 }
    )
  }
}
