import OpenAI from 'openai'

/**
 * Agnes AI API 配置常量
 * 文档: https://agnes-ai.com/doc
 */
export const AGNES_BASE_URL = 'https://apihub.agnes-ai.com/v1'
export const AGNES_IMAGE_MODEL = 'agnes-image-2.1-flash'
export const AGNES_VIDEO_MODEL = 'agnes-video-v2.0'

/**
 * Step 2: 生成壁纸图片
 * 支持任意 OpenAI 兼容图片接口（Agnes 默认，或用户自定义的 OpenAI 中转站）。
 * 返回图片 URL，或当接口只返回 base64 时返回 data: URL（可直接用于 <img>）。
 */
export interface ImageProvider {
  baseURL: string
  apiKey: string
  model: string
}

export interface ImageOptions {
  size?: string
  negativePrompt?: string
  /** 画质档：'high'(高清慢) | 'medium'(标准) | 'low'(快速) */
  quality?: string
}

const REMOTE_IMAGE_INLINE_TIMEOUT_MS = 12_000

/** 把通用尺寸映射到各模型实际支持的尺寸 */
function mapSize(model: string, size: string): string {
  const [w, h] = size.split('x').map(Number)
  const portrait = h > w
  const landscape = w > h
  if (model.includes('dall-e-3')) {
    return portrait ? '1024x1792' : landscape ? '1792x1024' : '1024x1024'
  }
  if (model.includes('gpt-image')) {
    return portrait ? '1024x1536' : landscape ? '1536x1024' : '1024x1024'
  }
  // Agnes 及其它支持自定义尺寸的接口：原样透传
  return size
}

/** 把各种形态的字符串（URL / data: / 纯 base64 / markdown 图片 / 夹带链接的文本）归一化为可显示的图片地址 */
function toImage(s: string): string | null {
  const t = s.trim()
  if (!t) return null
  const md = t.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/) // markdown ![](url)
  if (md) return md[1]
  if (t.startsWith('data:image')) return t
  if (/^https?:\/\/\S+$/.test(t)) return t
  if (t.length > 200 && /^[A-Za-z0-9+/=\s]+$/.test(t)) {
    return `data:image/png;base64,${t.replace(/\s/g, '')}` // 纯 base64
  }
  const link = t.match(/https?:\/\/[^\s"')]+/) // 文本里夹带的链接
  if (link) return link[0]
  return null
}

/** 从任意返回结构里尽力提取图片 */
function extractImage(raw: unknown): string | null {
  if (typeof raw === 'string') return toImage(raw)
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.data === 'string') return toImage(obj.data)

  const arr = Array.isArray(obj.data) ? (obj.data as unknown[]) : null
  const d = (arr ? arr[0] : obj) as Record<string, unknown>
  if (d && typeof d === 'object') {
    // 优先用自带的 base64（自包含、必定可显示）；URL 放最后（可能端口不通/需鉴权/过期）
    for (const k of ['b64_json', 'b64', 'base64', 'url', 'image_url', 'imageUrl', 'image']) {
      const v = d[k]
      if (typeof v === 'string' && v) {
        const img = toImage(v)
        if (img) return img
      }
    }
  }
  // chat 风格：choices[0].message.content 里嵌图片
  const content = (obj as { choices?: { message?: { content?: unknown } }[] })
    .choices?.[0]?.message?.content
  if (typeof content === 'string') return toImage(content)
  return null
}

/**
 * 把远程图片 URL 抓到服务端并转成 base64 data URL，
 * 这样前端显示与下载都不再依赖（可能鉴权/过期的）中转站链接。
 * 仅当图片与接口同域时才附带 Authorization，避免把令牌泄露给第三方 CDN。
 */
async function inlineRemoteImage(
  url: string,
  provider: ImageProvider
): Promise<string> {
  let headers: Record<string, string> = {}
  try {
    if (new URL(url).host !== new URL(provider.baseURL).host) {
      // 第三方 CDN 主机不在用户配置的 API 信任边界内，避免服务端代抓造成 SSRF。
      return url
    }
    if (new URL(url).host === new URL(provider.baseURL).host) {
      headers = { Authorization: `Bearer ${provider.apiKey}` }
    }
  } catch {
    /* URL 解析失败则不加头 */
  }
  const signal = AbortSignal.timeout(REMOTE_IMAGE_INLINE_TIMEOUT_MS)
  let res: Response
  try {
    res = await fetch(url, { headers, signal })
    if (!res.ok && headers.Authorization) res = await fetch(url, { signal }) // 重试无鉴权
  } catch (e) {
    // 网络层直接失败（DNS/超时/证书等）→ 把链接带上，方便定位
    throw new Error(`无法访问图片链接：${(e as Error).message}｜URL=${url.slice(0, 140)}`)
  }
  if (!res.ok) throw new Error(`下载生成的图片失败：HTTP ${res.status}（链接 ${url.slice(0, 80)}）`)
  const ct = res.headers.get('content-type') || ''
  const buf = Buffer.from(await res.arrayBuffer())
  // 链接返回的不是图片（可能是 HTML/JSON 错误页）→ 明确报错，而非静默破图
  if (ct && !ct.startsWith('image/')) {
    throw new Error(
      `生成的链接不是图片（content-type=${ct}）。返回片段：${buf.toString('utf8').slice(0, 160)}`
    )
  }
  return `data:${ct || 'image/png'};base64,${buf.toString('base64')}`
}

export async function generateImage(
  prompt: string,
  provider: ImageProvider,
  opts: ImageOptions = {}
): Promise<string> {
  const model = provider.model
  // gpt-image 系列在高画质 + 竖屏大图时经中转站转发很慢，给足 5 分钟
  const timeoutMs = model.includes('gpt-image') ? 300_000 : 120_000
  const client = new OpenAI({
    apiKey: provider.apiKey,
    baseURL: provider.baseURL,
    timeout: timeoutMs, // 超时报错而非无限挂起
    maxRetries: 0, // 失败立即返回，不静默重试（否则像卡住）
  })
  const size = mapSize(model, opts.size || '1024x1920')

  // 负面提示词：OpenAI 兼容接口无独立字段，附加到 prompt 末尾，通用且有效。
  // 始终附带一组通用画质基线负面词（背景糊化、手部畸形、图中带文字），
  // 这些是任何主题的插画都会出现的通用失败模式，不是针对某个主题的临时兜底；
  // 用户自定义的负面词追加在后面
  const baselineNegative =
    'blurry background, hazy background, out-of-focus background, low detail background, washed out background, low quality, lowres, jpeg artifacts, ' +
    'deformed hands, extra fingers, fused fingers, missing fingers, malformed hands, bad hand anatomy, mutated hands, ' +
    'text, caption, subtitle, watermark, logo, signature, character name label, technique name label, UI overlay, infographic annotation'
  const negative = [baselineNegative, opts.negativePrompt?.trim()]
    .filter(Boolean)
    .join(', ')
  const finalPrompt = `${prompt}. Avoid the following: ${negative}.`

  // 不同模型的额外参数（质量）。注意：gpt-image-1 不接受 response_format，
  // 返回 b64_json；dall-e-3 默认返回 url。统一读 url/b64_json 两种字段。
  const params: Record<string, unknown> = { model, prompt: finalPrompt, size, n: 1 }
  // 画质档：高清慢/标准/快速。低档能显著加快出图、避免超时。
  const q = opts.quality || 'high'
  // 注：曾加过 moderation: 'low'（官方 gpt-image 参数），但中转站的 gpt-image-2 是否支持未经验证，
  // 疑似导致请求挂起超时，已撤销。中转站模型的真实参数支持面需要向服务商确认，不要凭官方文档假设。
  if (model.includes('gpt-image')) params.quality = q // 'high' | 'medium' | 'low'
  else if (model.includes('dall-e-3')) params.quality = q === 'high' ? 'hd' : 'standard'

  const startedAt = Date.now()

  try {
    const response = await client.images.generate(
      params as unknown as OpenAI.Images.ImageGenerateParams
    )

    const img = extractImage(response)

    if (img) {
      // 远程链接 → 尝试抓回来内联为 base64，显示/下载更稳。
      // 但中转站/CDN 链接经常很慢或短暂不可达，不能因为回抓失败把已生成的图判失败。
      if (/^https?:\/\//.test(img)) {
        try {
          return await inlineRemoteImage(img, provider)
        } catch (e) {
          console.warn(
            '[generateImage] 图片链接内联失败，改用原始链接:',
            (e as Error).message
          )
          return img
        }
      }
      return img
    }

    // 没解析到图片：把接口实际返回的内容片段带回前端，方便定位
    const snippet =
      typeof response === 'string'
        ? (response as string)
        : JSON.stringify(response)

    // 返回的是网页 → Base URL 配错了
    if (/<!doctype html|<html[\s>]/i.test(snippet)) {
      throw new Error(
        `Base URL 配置错误：接口返回了网页而非 API 数据。请把「接口地址」填成 API 端点（通常以 /v1 结尾，例如 https://你的中转站域名/v1），不要填网站首页地址。`
      )
    }
    throw new Error(`接口未返回可识别的图片，原始返回：${snippet.slice(0, 220)}`)
  } catch (err) {
    const e = err as { status?: number; message?: string }
    // 只记录定位必需的最小信息，不打印请求返回体，避免泄露 Key/内容
    console.error('[generateImage] 失败:', {
      model,
      size,
      quality: q,
      status: e.status,
      elapsedMs: Date.now() - startedAt,
      message: e.message?.slice(0, 200),
    })
    throw err
  }
}

/**
 * Step 3: 调 agnes-video-v2.0 图生视频（异步任务）
 * API: POST https://apihub.agnes-ai.com/v1/videos
 * 返回 task_id，由前端每 5 秒调一次状态接口轮询，避免 serverless 长时间挂起
 */
export async function createVideoTask(
  apiKey: string,
  imageUrl: string,
  prompt: string
): Promise<string> {
  const res = await fetch(`${AGNES_BASE_URL}/videos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: AGNES_VIDEO_MODEL,
      prompt,
      image: imageUrl,
      width: 720,
      height: 1280,
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`视频任务创建失败: ${err.slice(0, 300)}`)
  }

  const data = await res.json()
  const taskId = data.task_id || data.video_id || data.id
  if (!taskId) {
    throw new Error('视频任务创建失败：未返回 task_id')
  }

  return taskId
}

export interface VideoTaskStatus {
  /** 'pending' 生成中；'done' 完成；出错直接 throw */
  state: 'pending' | 'done'
  videoUrl?: string
}

/** 查询一次视频任务状态（不轮询，轮询由前端控制节奏） */
export async function getVideoTaskStatus(
  apiKey: string,
  taskId: string
): Promise<VideoTaskStatus> {
  const res = await fetch(`${AGNES_BASE_URL}/videos/${taskId}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  })

  if (!res.ok) {
    throw new Error(`查询视频状态失败: ${(await res.text()).slice(0, 300)}`)
  }

  const data = await res.json()
  const status = data.status || data.state

  if (status === 'succeeded' || status === 'completed') {
    const videoUrl = data.video_url || data.url || data.output?.[0]
    if (!videoUrl) throw new Error('视频已完成但未返回 URL')
    return { state: 'done', videoUrl }
  }

  if (status === 'failed' || status === 'error') {
    throw new Error(`视频生成失败: ${data.error || data.message || status}`)
  }

  return { state: 'pending' }
}
