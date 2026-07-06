import { NextRequest, NextResponse } from 'next/server'
import { createVideoTask, pollVideoTask } from '@/lib/agnes'

export async function POST(req: NextRequest) {
  const { imageUrl, prompt, apiKey } = await req.json()

  if (!apiKey) {
    return NextResponse.json({ error: '请先配置 API Key' }, { status: 400 })
  }
  if (!imageUrl) {
    return NextResponse.json({ error: '缺少图片 URL' }, { status: 400 })
  }

  try {
    const taskId = await createVideoTask(apiKey, imageUrl, prompt)
    const videoUrl = await pollVideoTask(apiKey, taskId)
    return NextResponse.json({ videoUrl })
  } catch (err) {
    return NextResponse.json(
      { error: `视频生成失败: ${(err as Error).message}` },
      { status: 500 }
    )
  }
}