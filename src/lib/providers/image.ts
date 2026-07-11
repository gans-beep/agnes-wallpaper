import { generateImage as generateOpenAICompatibleImage } from '../agnes'
import { estimateImageCost } from './catalog'
import { assertExternalHttpsUrl } from '../security/url'
import type {
  ImageGenerationRequest,
  ImageGenerationResult,
  ProviderCredentials,
} from './types'

const MAX_REFERENCE_DATA_URL_LENGTH = 6_990_508
const WAN_IMAGE_URL =
  'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation'
const VOLCENGINE_IMAGE_URL =
  'https://ark.cn-beijing.volces.com/api/v3/images/generations'

export function validateImageRequest(input: ImageGenerationRequest): string[] {
  const issues: string[] = []
  if (!input.prompt?.trim()) issues.push('缺少图片提示词')
  if (input.prompt?.length > 12_000) issues.push('图片提示词不能超过 12000 个字符')
  if (!['wan', 'volcengine', 'agnes', 'openai'].includes(input.provider)) {
    issues.push('不支持的图片 Provider')
  }
  if (!input.model?.trim()) issues.push('缺少图片模型')
  if (!/^\d{3,5}x\d{3,5}$/.test(input.size)) issues.push('图片尺寸格式无效')
  if (input.references.length > 3) issues.push('最多上传 3 张参考图')

  for (const value of input.references as unknown[]) {
    if (!value || typeof value !== 'object') {
      issues.push('参考图数据格式无效')
      break
    }
    const reference = value as Record<string, unknown>
    if (
      typeof reference.dataUrl !== 'string' ||
      typeof reference.role !== 'string' ||
      !['identity', 'outfit', 'scene'].includes(reference.role) ||
      typeof reference.kind !== 'string' ||
      !['anime', 'generated', 'realPerson'].includes(reference.kind)
    ) {
      issues.push('参考图数据格式无效')
      break
    }
    if (reference.dataUrl.length > MAX_REFERENCE_DATA_URL_LENGTH) {
      issues.push('单张参考图不能超过 5 MB')
      break
    }
    if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(reference.dataUrl)) {
      issues.push('参考图仅支持 PNG、JPEG 或 WebP data URL')
      break
    }
  }
  return issues
}

export function buildWanImageRequest(input: ImageGenerationRequest) {
  return {
    model: input.model,
    input: {
      messages: [
        {
          role: 'user',
          content: [
            { text: input.prompt },
            ...input.references.map((reference) => ({ image: reference.dataUrl })),
          ],
        },
      ],
    },
    parameters: {
      prompt_extend: true,
      watermark: false,
      n: 1,
      enable_interleave: false,
      size: input.size.replace('x', '*'),
    },
  }
}

export function buildVolcengineImageRequest(input: ImageGenerationRequest) {
  return {
    model: input.model,
    prompt: input.prompt,
    ...(input.references.length
      ? { image: input.references.map((reference) => reference.dataUrl) }
      : {}),
    size: input.quality === 'quality' ? '4K' : '2K',
    response_format: 'b64_json',
    watermark: false,
    sequential_image_generation: 'disabled',
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : null
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function normalizeImageValue(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null
  if (/^https:\/\//.test(value) || /^data:image\//.test(value)) return value
  if (/^[A-Za-z0-9+/=\r\n]+$/.test(value)) {
    return `data:image/png;base64,${value.replace(/\s/g, '')}`
  }
  return null
}

export function normalizeImageResponse(raw: unknown): string | null {
  const root = asRecord(raw)
  if (!root) return null

  const data = asRecord(asArray(root.data)[0])
  for (const field of ['b64_json', 'url', 'image_url', 'image']) {
    const image = normalizeImageValue(data?.[field])
    if (image) return image
  }

  const output = asRecord(root.output)
  const choice = asRecord(asArray(output?.choices)[0])
  const message = asRecord(choice?.message)
  for (const item of asArray(message?.content)) {
    const content = asRecord(item)
    for (const field of ['image', 'image_url', 'url', 'b64_json']) {
      const image = normalizeImageValue(content?.[field])
      if (image) return image
    }
  }

  for (const item of asArray(output?.results)) {
    const result = asRecord(item)
    for (const field of ['url', 'image_url', 'b64_json']) {
      const image = normalizeImageValue(result?.[field])
      if (image) return image
    }
  }
  return null
}

async function postJson(
  url: string,
  apiKey: string,
  body: unknown
): Promise<unknown> {
  await assertExternalHttpsUrl(url)
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  })
  const rawText = await response.text()
  let data: unknown
  try {
    data = JSON.parse(rawText)
  } catch {
    data = null
  }
  if (!response.ok) {
    const detail = asRecord(data)
    const message =
      asRecord(detail?.error)?.message || detail?.message || rawText.slice(0, 240)
    throw new Error(`图片 Provider 请求失败（HTTP ${response.status}）：${String(message)}`)
  }
  return data
}

export async function generateProviderImage(
  input: ImageGenerationRequest,
  credentials: ProviderCredentials
): Promise<ImageGenerationResult> {
  const issues = validateImageRequest(input)
  if (issues.length) throw new Error(issues.join('；'))
  if (!credentials.apiKey.trim()) throw new Error('缺少图片 Provider API Key')
  if (credentials.baseURL) await assertExternalHttpsUrl(credentials.baseURL)

  const startedAt = Date.now()
  let imageUrl: string | null = null

  if (input.provider === 'wan') {
    const raw = await postJson(
      credentials.baseURL || WAN_IMAGE_URL,
      credentials.apiKey,
      buildWanImageRequest(input)
    )
    imageUrl = normalizeImageResponse(raw)
  } else if (input.provider === 'volcengine') {
    const raw = await postJson(
      credentials.baseURL || VOLCENGINE_IMAGE_URL,
      credentials.apiKey,
      buildVolcengineImageRequest(input)
    )
    imageUrl = normalizeImageResponse(raw)
  } else {
    imageUrl = await generateOpenAICompatibleImage(
      input.prompt,
      {
        apiKey: credentials.apiKey,
        baseURL: credentials.baseURL || 'https://apihub.agnes-ai.com/v1',
        model: input.model,
      },
      { size: input.size, quality: input.quality === 'quality' ? 'high' : 'low' }
    )
  }

  if (!imageUrl) throw new Error('图片 Provider 未返回可识别的图片')
  return {
    imageUrl,
    provider: input.provider,
    model: input.model,
    estimatedCost: estimateImageCost({
      provider: input.provider,
      model: input.model,
      count: 1,
    }),
    durationMs: Date.now() - startedAt,
  }
}
