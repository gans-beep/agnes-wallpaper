import { NextResponse } from 'next/server'
import { getPlatformKey } from '@/lib/platform'

export const runtime = 'nodejs'
// 环境变量在运行时才确定，禁止构建期固化
export const dynamic = 'force-dynamic'

/** 前端启动时探测：平台是否托管了 Agnes Key（托管则免配置可用） */
export async function GET() {
  return NextResponse.json({ platformKey: !!getPlatformKey() })
}
