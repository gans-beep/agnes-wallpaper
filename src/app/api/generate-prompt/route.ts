import { NextRequest, NextResponse } from 'next/server'
import { generatePrompt, type TextProvider } from '@/lib/agnes'
import { resolveAgnesKey, consumeQuota, getClientIp } from '@/lib/platform'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  const { userInput, style, apiKey, textProvider } = await req.json()

  if (!userInput) {
    return NextResponse.json({ error: '请输入描述' }, { status: 400 })
  }

  // 有中转站文本模型则优先用它（更强、更懂原作）；否则用 Agnes
  const tp: TextProvider | undefined =
    textProvider?.baseURL && textProvider?.apiKey && textProvider?.model
      ? textProvider
      : undefined

  const { key, isPlatform } = resolveAgnesKey(apiKey)
  if (!tp && !key) {
    return NextResponse.json({ error: '请先配置 API Key' }, { status: 400 })
  }
  if (!tp && isPlatform) {
    const limited = consumeQuota(getClientIp(req), 'prompt')
    if (limited) return NextResponse.json({ error: limited }, { status: 429 })
  }

  try {
    const prompt = await generatePrompt(key, userInput, style, tp)
    return NextResponse.json({ prompt })
  } catch (err) {
    // 中转站文本模型失败（如模型名不对）→ 若有 Agnes Key 则回退，保证可用
    if (tp && key) {
      try {
        const prompt = await generatePrompt(key, userInput, style)
        return NextResponse.json({ prompt, fallback: true })
      } catch {
        /* 回退也失败，走下面统一报错 */
      }
    }
    return NextResponse.json(
      { error: `提示词生成失败: ${(err as Error).message}` },
      { status: 500 }
    )
  }
}
