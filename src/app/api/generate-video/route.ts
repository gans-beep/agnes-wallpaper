import { NextRequest, NextResponse } from 'next/server'
import { createVideoTask, getVideoTaskStatus } from '@/lib/agnes'
import { resolveAgnesKey, consumeQuota, getClientIp } from '@/lib/platform'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * 图生视频，两步式（避免 serverless 单请求挂 3 分钟）：
 * 1. { action: 'create', imageUrl, prompt } → { taskId }
 * 2. { action: 'status', taskId } → { videoUrl? }（未完成时 videoUrl 为空，前端隔 5 秒再查）
 */
export async function POST(req: NextRequest) {
  const { action, imageUrl, prompt, taskId, apiKey } = await req.json()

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
