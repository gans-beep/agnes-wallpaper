import type { NextRequest } from 'next/server'

/**
 * 平台托管 Key 模式（盈利模式的前置）：
 * 服务端 .env 配置 AGNES_API_KEY 后，访客无需自带 Key 即可使用，
 * 平台代付 API 成本 → 才能对用户收费。
 * 未配置时退回「用户自带 Key」模式，行为与旧版一致。
 */
export function getPlatformKey(): string {
  return process.env.AGNES_API_KEY?.trim() || ''
}

/** 客户端带了自己的 Key 就用客户端的；否则用平台 Key（并计入限额） */
export function resolveAgnesKey(clientKey?: string): {
  key: string
  isPlatform: boolean
} {
  const trimmed = clientKey?.trim()
  if (trimmed) return { key: trimmed, isPlatform: false }
  return { key: getPlatformKey(), isPlatform: true }
}

export type QuotaKind = 'prompt' | 'image' | 'video'

/** 平台代付时的每 IP 每日限额，防止免费额度被刷爆 */
const DAILY_LIMITS: Record<QuotaKind, number> = {
  prompt: 100,
  image: 40,
  video: 5,
}

// 内存限流：单实例部署够用；上多实例/serverless 时换 Redis 或 DB 计数
const usage = new Map<string, { day: string; counts: Record<QuotaKind, number> }>()

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local'
  )
}

/**
 * 消耗一次配额。返回 null 表示放行；返回字符串表示已超限（内容为提示语）。
 * 仅在使用平台 Key 时调用；用户自带 Key 不限额。
 */
export function consumeQuota(ip: string, kind: QuotaKind): string | null {
  const today = new Date().toISOString().slice(0, 10)
  let entry = usage.get(ip)
  if (!entry || entry.day !== today) {
    entry = { day: today, counts: { prompt: 0, image: 0, video: 0 } }
    usage.set(ip, entry)
    // 简单清理：跨天后把别的过期条目也顺手清掉，防内存无限涨
    if (usage.size > 5000) {
      usage.forEach((v, k) => {
        if (v.day !== today) usage.delete(k)
      })
    }
  }
  if (entry.counts[kind] >= DAILY_LIMITS[kind]) {
    return `今日免费额度已用完（${kind === 'image' ? '图片' : kind === 'video' ? '视频' : '提示词'} ${DAILY_LIMITS[kind]} 次/天）。可在「设置 Key」里填入自己的 Agnes Key 继续使用。`
  }
  entry.counts[kind] += 1
  return null
}
