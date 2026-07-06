import OpenAI from 'openai'

/**
 * Agnes AI API 配置常量
 * 文档: https://agnes-ai.com/doc
 */
export const AGNES_BASE_URL = 'https://apihub.agnes-ai.com/v1'
export const AGNES_TEXT_MODEL = 'agnes-2.0-flash'
export const AGNES_IMAGE_MODEL = 'agnes-image-2.1-flash'
export const AGNES_VIDEO_MODEL = 'agnes-video-v2.0'

/**
 * 创建 Agnes API 客户端
 * 兼容 OpenAI SDK，只需改 baseURL 和 apiKey
 */
export function createAgnesClient(apiKey: string): OpenAI {
  return new OpenAI({
    apiKey,
    baseURL: AGNES_BASE_URL,
  })
}

/**
 * 文本模型 provider：可用用户的 OpenAI 中转站（如 gpt-4o）替代 agnes-2.0-flash 写提示词，
 * 强模型更懂动漫原作，写出的提示词还原度、协调度远高于 flash。
 */
export interface TextProvider {
  baseURL: string
  apiKey: string
  model: string
}

/**
 * Step 1: 生成专业图片提示词
 * 用户输入简短中文描述 → 输出英文专业 prompt。
 * 默认用 agnes-2.0-flash；若传入 textProvider 则改用该中转站的强文本模型。
 */
export async function generatePrompt(
  apiKey: string,
  userInput: string,
  style?: string,
  textProvider?: TextProvider
): Promise<string> {
  const client = textProvider
    ? new OpenAI({ apiKey: textProvider.apiKey, baseURL: textProvider.baseURL })
    : createAgnesClient(apiKey)
  const textModel = textProvider?.model || AGNES_TEXT_MODEL

  // 用户没选预设时，默认走"动漫原作风"，因为多数壁纸诉求是还原动漫/游戏角色
  const styleHint = style
    ? `Preferred style: ${style}.`
    : 'Preferred style: faithful anime official-art / key-visual illustration, vibrant cel-shaded colors, clean lineart, dramatic anime composition.'

  // 用户描述里若带"真实/写实/realistic"等诉求，放开第 5 条的硬性禁词限制，
  // 改用"半写实渲染"折中，而不是整段被规则吃掉
  const wantsRealism = /真实|写实|realistic|photoreal/i.test(userInput + styleHint)
  const realismRule = wantsRealism
    ? '5. The user explicitly asked for a realistic look. Blend faithful anime character design with SEMI-REALISTIC rendering: detailed painterly digital-art textures, realistic light falloff and shadow, physically-plausible material rendering (skin, fabric, stone, metal), while keeping character faces/proportions in a recognizable anime style. Do NOT ask for full photographic photorealism on anime faces (it breaks likeness on this model) — describe it as "semi-realistic anime-CG hybrid, painterly realism, detailed realistic lighting and textures".'
    : '5. Faithful 2D anime illustration look. Avoid the word "realistic" / "photorealistic" for anime subjects.'

  const response = await client.chat.completions.create({
    model: textModel,
    messages: [
      {
        role: 'system',
        content: `You are a professional AI image prompt engineer for high-quality anime/illustration wallpapers.
${styleHint}

Write ONE detailed English prompt, structured as:
[Subject] + [Scene/Environment] + [Style] + [Lighting] + [Composition] + [Quality].

Rules for maximum fidelity and quality:
1. If the user names a known anime/game/movie character, KEEP that character's proper name in the prompt (e.g. "Naruto Uzumaki", "Sasuke Uchiha") AND also append their canonical visual details: hair color/shape, eye color, facial markings, outfit colors and details, headgear/accessories. Name + detailed appearance together gives the most faithful, recognizable result.
1b. SIGNATURE TECHNIQUE FIDELITY (important — a common failure mode is a generic glow that doesn't read as the real technique): if the character has a well-known signature technique/attack, NAME it explicitly by its real proper name (e.g. "Rasengan", "Chidori", "Raikiri", "Sharingan", "Susanoo") AND describe its exact iconic visual shape so the model draws the correct silhouette, not a vague aura — e.g. for Rasengan: "a tight spinning spiral orb of blue-white chakra swirling in the palm"; for Chidori/Raikiri: "a concentrated blade-like mass of crackling blue-white lightning covering the hand and forearm". Proper technique names are safe content, NOT violent wording — always include them.
1c. HAND ANATOMY (important, general rule — hands are the single most common rendering failure in ANY character illustration, not just this scene): whenever a character's hand(s) are visible or performing a gesture/holding something/channeling an effect, explicitly state "anatomically correct hands, five fingers per hand, natural finger proportions and pose" in the prompt.
1d. MOOD-MATCHED EXPRESSION (important, general rule — do not let expression default to a generic smile regardless of context): infer each character's facial expression and body tension from the requested tone/atmosphere of the scene and state it explicitly, instead of leaving it unspecified. A tense standoff/rivalry needs "serious, focused expression, narrowed eyes, tense jaw, intense gaze" — NOT smiling or cheerful. A joyful/peaceful scene needs a genuine warm expression. Match the expression to the mood every time, for every character in the scene.
2. ERA & OUTFIT CONSISTENCY (important): when multiple characters appear, lock them ALL to the SAME timeline/series so their ages and outfits match — state the shared series and "same era" explicitly. Describe each character's outfit in concrete, unambiguous visual detail tied to ONE specific canonical version (exact colors, garment shapes, emblem placement) rather than a vague "matching style", which otherwise causes the model to improvise a distorted/hybrid costume design.
3. COHESIVE SINGLE SCENE (important — avoid a pasted/collage look): describe ONE unified illustration where the characters share the SAME environment, lighting, and perspective, ideally interacting or facing each other within the scene. Add: "single cohesive illustration, both characters in the same environment, consistent lighting and perspective, NOT a split-screen or collage".
4. RICH & SHARP BACKGROUND (important — a common failure mode is a blurry/foggy background): give a specific, detailed environment AND explicitly state that the background is rendered with the SAME level of sharpness and detail as the characters — crisp and legible, NOT blurred, NOT hazy, deep atmospheric perspective achieved through color and lighting rather than blur.
4b. CANONICAL LOCATION FIDELITY (important — a common failure mode is a generic/unrecognizable landmark): if the scene matches a well-known canonical confrontation or location from the source material, name the REAL location and its specific identifiable landmarks by name instead of a vague approximation — e.g. for a Naruto vs Sasuke confrontation use "Valley of the End, twin colossal stone statues of Hashirama Senju and Madara Uchiha carved facing each other into the cliffs on opposite sides of the waterfall". Describe those named landmark statues/features as crisply detailed and in sharp focus (see rule 4).
${realismRule}
6. CONTENT-SAFETY (critical — the image model rejects violent wording with a 400 error). Even if the user asks for a "fight" or "battle", render it as a heroic, dramatic STANDOFF / face-off, NOT graphic violence. Do NOT use words describing violent ACTIONS: fight, battle, clash, attack, explosion, blast, weapon, blade (as a weapon), blood, hit, strike, wielding, combat, war. Proper technique/jutsu NAMES (Rasengan, Chidori, Raikiri, Sharingan, etc., per rule 1b) are NOT violent wording and should still be used. INSTEAD of violent action verbs use safe cinematic wording: "dynamic heroic pose", "powerful stance facing each other", "dramatic confrontation of two rivals", "epic cinematic atmosphere".
7. Add concrete quality boosters: "masterpiece, best quality, highly detailed, sharp focus throughout (foreground AND background), dramatic lighting, official key visual, studio-quality anime".
8. PURE ILLUSTRATION, NO TEXT (important, general rule): this is a wallpaper illustration, not an infographic — it must NEVER contain any rendered text, captions, subtitles, character-name labels, technique-name labels, watermarks, logos, or UI/diagram overlays. Do not describe or imply any on-image text or labeling.
9. End the prompt with "vertical wallpaper composition, ultra detailed, 8k, no blur, no depth-of-field haze on background elements, no text, no captions, no watermark".

Output ONLY the final prompt text, nothing else.`,
      },
      { role: 'user', content: userInput },
    ],
    temperature: 0.8,
  })

  return response.choices[0]?.message?.content?.trim() || userInput
}

/**
 * Step 2: 生成壁纸图片
 * 支持任意 OpenAI 兼容图片接口（Agnes 默认，或用户自定义的 OpenAI 中转站）。
 * 返回图片 URL，或当接口只返回 base64 时返回 data: URL（可直接用于 <img>）。
 */
export interface ImageProvider {
  kind?: 'openai' | 'sd-webui'
  baseURL: string
  apiKey: string
  model: string
  /** 可选：文本模型（如 gpt-4o/gpt-5.5）来写提示词，替代弱的 agnes-2.0-flash */
  textModel?: string
  /** 可选：文本模型的独立 Base URL / Key；留空则沿用上面图片的 baseURL / apiKey */
  textBaseURL?: string
  textApiKey?: string
  sdSampler?: string
  sdSteps?: number
  sdCfgScale?: number
  sdCheckpoint?: string
}

export interface ImageOptions {
  size?: string
  negativePrompt?: string
  /** 画质档：'high'(高清慢) | 'medium'(标准) | 'low'(快速) */
  quality?: string
}

const REMOTE_IMAGE_INLINE_TIMEOUT_MS = 12_000

const SD_WEBUI_TIMEOUT_MS = 240_000

const SD_WEBUI_SIZE_MAP: Record<string, { width: number; height: number }> = {
  '1024x1920': { width: 512, height: 896 },
  '1280x720': { width: 896, height: 512 },
  '1024x1024': { width: 768, height: 768 },
  '1024x1366': { width: 640, height: 896 },
}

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

function summarizeForLog(value: unknown): string {
  try {
    return JSON.stringify(value, (_key, v) => {
      if (typeof v === 'string' && v.length > 240) {
        return `${v.slice(0, 120)}…[${v.length} chars]`
      }
      return v
    })
  } catch {
    return String(value)
  }
}

function normalizeBaseURL(baseURL: string): string {
  return baseURL.trim().replace(/\/+$/, '')
}

function sdSize(size = '1024x1920') {
  return SD_WEBUI_SIZE_MAP[size] || SD_WEBUI_SIZE_MAP['1024x1920']
}

async function generateImageWithSdWebui(
  prompt: string,
  provider: ImageProvider,
  opts: ImageOptions = {}
): Promise<string> {
  const { width, height } = sdSize(opts.size)
  const q = opts.quality || 'medium'
  const steps =
    provider.sdSteps ||
    (q === 'high' ? 28 : q === 'low' ? 16 : 22)
  const cfgScale = provider.sdCfgScale || 6.5
  const sampler = provider.sdSampler || 'DPM++ 2M Karras'
  const negative =
    opts.negativePrompt?.trim() ||
    'low quality, worst quality, lowres, blurry, jpeg artifacts, text, watermark, logo, bad anatomy, bad hands, extra fingers, missing fingers'

  const body: Record<string, unknown> = {
    prompt,
    negative_prompt: negative,
    width,
    height,
    steps,
    cfg_scale: cfgScale,
    sampler_name: sampler,
    batch_size: 1,
    n_iter: 1,
    restore_faces: false,
    tiling: false,
    send_images: true,
    save_images: false,
  }

  if (provider.sdCheckpoint?.trim()) {
    body.override_settings = {
      sd_model_checkpoint: provider.sdCheckpoint.trim(),
    }
    body.override_settings_restore_afterwards = true
  }

  const startedAt = Date.now()
  console.log('[sd-webui] 开始请求:', {
    baseURL: provider.baseURL,
    model: provider.model,
    width,
    height,
    steps,
    sampler,
    promptLength: prompt.length,
  })

  const res = await fetch(`${normalizeBaseURL(provider.baseURL)}/sdapi/v1/txt2img`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(SD_WEBUI_TIMEOUT_MS),
  })

  const text = await res.text()
  if (!res.ok) {
    throw new Error(
      `本地 Forge/A1111 出图失败：HTTP ${res.status}。请确认 WebUI 已用 --api 启动，地址为 ${provider.baseURL}。返回：${text.slice(0, 220)}`
    )
  }

  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(`本地 Forge/A1111 返回了非 JSON 内容：${text.slice(0, 220)}`)
  }

  const images = (data as { images?: unknown }).images
  const first = Array.isArray(images) ? images[0] : null
  if (typeof first !== 'string' || !first) {
    throw new Error(`本地 Forge/A1111 未返回图片：${summarizeForLog(data).slice(0, 220)}`)
  }

  console.log('[sd-webui] 接口耗时:', `${Date.now() - startedAt}ms`)
  return first.startsWith('data:image') ? first : `data:image/png;base64,${first}`
}

export async function generateImage(
  prompt: string,
  provider: ImageProvider,
  opts: ImageOptions = {}
): Promise<string> {
  if (provider.kind === 'sd-webui') {
    return generateImageWithSdWebui(prompt, provider, opts)
  }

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
  console.log('[generateImage] 开始请求:', {
    baseURL: provider.baseURL,
    model,
    size,
    quality: q,
    promptLength: finalPrompt.length,
  })

  try {
    const response = await client.images.generate(
      params as unknown as OpenAI.Images.ImageGenerateParams
    )

    console.log('[generateImage] 接口耗时:', `${Date.now() - startedAt}ms`)
    console.log('[generateImage] 原始返回摘要:', summarizeForLog(response).slice(0, 1200))

    const img = extractImage(response)
    console.log(
      '[generateImage] 提取结果:',
      img ? `${img.slice(0, 120)}${img.length > 120 ? '…' : ''}` : '(未提取到)'
    )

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
    console.error('[generateImage] 未识别的返回:', snippet.slice(0, 1000))

    // 返回的是网页 → Base URL 配错了
    if (/<!doctype html|<html[\s>]/i.test(snippet)) {
      throw new Error(
        `Base URL 配置错误：接口返回了网页而非 API 数据。请把「接口地址」填成 API 端点（通常以 /v1 结尾，例如 https://你的中转站域名/v1），不要填网站首页地址。`
      )
    }
    throw new Error(`接口未返回可识别的图片，原始返回：${snippet.slice(0, 220)}`)
  } catch (err) {
    const e = err as { status?: number; error?: unknown; message?: string }
    console.error('[generateImage] 请求参数:', {
      baseURL: provider.baseURL,
      model,
      size,
      quality: q,
      promptLength: finalPrompt.length,
      elapsedMs: Date.now() - startedAt,
    })
    console.error('[generateImage] 原始错误:', e.status, JSON.stringify(e.error ?? e.message))
    throw err
  }
}

/**
 * Step 3: 调 agnes-video-v2.0 图生视频（异步任务）
 * API: POST https://apihub.agnes-ai.com/v1/videos
 * 返回 task_id，需轮询获取结果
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
    throw new Error(`视频任务创建失败: ${err}`)
  }

  const data = await res.json()
  const taskId = data.task_id || data.video_id || data.id
  if (!taskId) {
    throw new Error('视频任务创建失败：未返回 task_id')
  }

  return taskId
}

/**
 * 轮询视频任务状态
 * 每 5 秒检查一次，最多等待 3 分钟
 */
export async function pollVideoTask(
  apiKey: string,
  taskId: string,
  maxAttempts = 36
): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const res = await fetch(`${AGNES_BASE_URL}/videos/${taskId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    })

    if (!res.ok) {
      throw new Error(`查询视频状态失败: ${await res.text()}`)
    }

    const data = await res.json()
    const status = data.status || data.state

    if (status === 'succeeded' || status === 'completed') {
      const videoUrl = data.video_url || data.url || data.output?.[0]
      if (!videoUrl) throw new Error('视频已完成但未返回 URL')
      return videoUrl
    }

    if (status === 'failed' || status === 'error') {
      throw new Error(`视频生成失败: ${data.error || data.message}`)
    }

    // 等待 5 秒后重试
    await new Promise((r) => setTimeout(r, 5000))
  }

  throw new Error('视频生成超时（3 分钟）')
}
