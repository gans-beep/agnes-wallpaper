import { createVideoTask, getVideoTaskStatus } from '../agnes'
import { estimateVideoCost, getVideoCapabilityIssues } from './catalog'
import { assertExternalHttpsUrl, validateExternalHttpsUrl } from '../security/url'
import type {
  ProviderCredentials,
  ProviderId,
  VideoGenerationRequest,
  VideoTask,
  VideoTaskStatus,
} from './types'

const WAN_CREATE_URL =
  'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis'
const WAN_STATUS_URL = 'https://dashscope.aliyuncs.com/api/v1/tasks'
const VOLCENGINE_TASK_URL =
  'https://ark.cn-beijing.volces.com/api/v3/contents/generations/tasks'
const BIGMODEL_CREATE_URL =
  'https://open.bigmodel.cn/api/paas/v4/videos/generations'
const BIGMODEL_STATUS_URL =
  'https://open.bigmodel.cn/api/paas/v4/async-result'

export function validateVideoRequest(input: VideoGenerationRequest): string[] {
  const issues = getVideoCapabilityIssues(input)
  if (!input.prompt?.trim()) issues.unshift('缺少视频导演提示词')
  if (input.prompt?.length > 12_000) issues.unshift('视频提示词不能超过 12000 个字符')
  if (!input.imageUrl?.trim()) issues.unshift('缺少视频首帧')
  if (!input.model?.trim()) issues.unshift('缺少视频模型')

  if (/^data:image\//i.test(input.imageUrl)) {
    if (input.imageUrl.length > 13_981_016) {
      issues.push('视频首帧不能超过 10 MB')
    }
    if (input.provider === 'wan') {
      issues.push('Wan 图生视频需要可公开访问的 HTTPS 首帧 URL')
    }
    if (input.provider === 'volcengine') {
      issues.push('Seedance 图生视频需要可公开访问的 HTTPS 首帧 URL')
    }
  } else if (!/^https:\/\//i.test(input.imageUrl)) {
    issues.push('视频首帧必须是 HTTPS URL 或受支持的图片 data URL')
  }
  return issues
}

export function buildWanVideoRequest(input: VideoGenerationRequest) {
  return {
    model: input.model,
    input: {
      prompt: input.prompt,
      img_url: input.imageUrl,
    },
    parameters: {
      resolution: input.resolution.toUpperCase(),
      prompt_extend: true,
      duration: input.durationSeconds,
      audio: input.hasAudio,
      watermark: false,
    },
  }
}

export function buildVolcengineVideoRequest(input: VideoGenerationRequest) {
  return {
    model: input.model,
    content: [
      { type: 'text', text: input.prompt },
      {
        type: 'image_url',
        image_url: { url: input.imageUrl },
        role: 'first_frame',
      },
    ],
    resolution: input.resolution,
    ratio: input.aspectRatio,
    duration: input.durationSeconds,
    generate_audio: input.hasAudio,
    watermark: false,
  }
}

function videoSize(input: VideoGenerationRequest): string {
  const longEdge = input.resolution === '1080p' ? 1920 : input.resolution === '720p' ? 1280 : 854
  const shortEdge = input.resolution === '1080p' ? 1080 : input.resolution === '720p' ? 720 : 480
  return input.aspectRatio === '9:16'
    ? `${shortEdge}x${longEdge}`
    : `${longEdge}x${shortEdge}`
}

export function buildBigModelVideoRequest(input: VideoGenerationRequest) {
  return {
    model: input.model,
    prompt: input.prompt,
    image_url: input.imageUrl,
    quality: 'speed',
    with_audio: input.hasAudio,
    size: videoSize(input),
    fps: 30,
    duration: input.durationSeconds,
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : null
}

function findString(value: unknown, keys: Set<string>): string | null {
  const record = asRecord(value)
  if (record) {
    for (const [key, item] of Object.entries(record)) {
      if (keys.has(key) && typeof item === 'string' && item) return item
    }
    for (const item of Object.values(record)) {
      const found = findString(item, keys)
      if (found) return found
    }
  } else if (Array.isArray(value)) {
    for (const item of value) {
      const found = findString(item, keys)
      if (found) return found
    }
  }
  return null
}

function findNumber(value: unknown, keys: Set<string>): number | null {
  const record = asRecord(value)
  if (record) {
    for (const [key, item] of Object.entries(record)) {
      if (keys.has(key) && typeof item === 'number' && Number.isFinite(item)) return item
    }
    for (const item of Object.values(record)) {
      const found = findNumber(item, keys)
      if (found != null) return found
    }
  } else if (Array.isArray(value)) {
    for (const item of value) {
      const found = findNumber(item, keys)
      if (found != null) return found
    }
  }
  return null
}

export function normalizeVideoCreateResponse(raw: unknown): string | null {
  return findString(raw, new Set(['task_id', 'taskId', 'id', 'request_id']))
}

export function normalizeVideoStatusResponse(raw: unknown): VideoTaskStatus {
  const status = findString(raw, new Set(['task_status', 'taskStatus', 'status', 'state']))
    ?.toLowerCase()
  const videoUrl = findString(raw, new Set(['video_url', 'videoUrl', 'url']))
  const actualCostCny = findNumber(raw, new Set(['total_price', 'actual_cost', 'cost']))

  if (status && ['failed', 'error', 'cancelled', 'canceled'].includes(status)) {
    return {
      state: 'FAILED',
      error: findString(raw, new Set(['error', 'message', 'reason'])) || '视频生成失败',
    }
  }
  if (
    videoUrl &&
    ['succeeded', 'success', 'completed', 'done'].includes(status || '') &&
    validateExternalHttpsUrl(videoUrl)
  ) {
    return { state: 'FAILED', error: '视频 Provider 返回了不安全的成片地址' }
  }
  if (videoUrl && (!status || ['succeeded', 'success', 'completed', 'done'].includes(status))) {
    return {
      state: 'SUCCEEDED',
      videoUrl,
      ...(actualCostCny != null ? { actualCostCny } : {}),
    }
  }
  return { state: 'PENDING' }
}

async function requestJson(
  method: 'GET' | 'POST',
  url: string,
  apiKey: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {}
): Promise<unknown> {
  await assertExternalHttpsUrl(url)
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(60_000),
  })
  const text = await response.text()
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    data = null
  }
  if (!response.ok) {
    const message = findString(data, new Set(['message', 'error', 'reason'])) || text.slice(0, 240)
    throw new Error(`视频 Provider 请求失败（HTTP ${response.status}）：${message}`)
  }
  return data
}

export async function createProviderVideoTask(
  input: VideoGenerationRequest,
  credentials: ProviderCredentials
): Promise<VideoTask> {
  const issues = validateVideoRequest(input)
  if (issues.length) throw new Error(issues.join('；'))
  if (!credentials.apiKey.trim()) throw new Error('缺少视频 Provider API Key')

  let taskId: string | null = null
  if (input.provider === 'wan') {
    const raw = await requestJson(
      'POST',
      credentials.baseURL || WAN_CREATE_URL,
      credentials.apiKey,
      buildWanVideoRequest(input),
      { 'X-DashScope-Async': 'enable' }
    )
    taskId = normalizeVideoCreateResponse(raw)
  } else if (input.provider === 'volcengine') {
    const raw = await requestJson(
      'POST',
      credentials.baseURL || VOLCENGINE_TASK_URL,
      credentials.apiKey,
      buildVolcengineVideoRequest(input)
    )
    taskId = normalizeVideoCreateResponse(raw)
  } else if (input.provider === 'bigmodel') {
    const raw = await requestJson(
      'POST',
      credentials.baseURL || BIGMODEL_CREATE_URL,
      credentials.apiKey,
      buildBigModelVideoRequest(input)
    )
    taskId = normalizeVideoCreateResponse(raw)
  } else if (input.provider === 'agnes') {
    taskId = await createVideoTask(credentials.apiKey, input.imageUrl, input.prompt)
  }

  if (!taskId) throw new Error('视频 Provider 未返回任务 ID')
  return {
    taskId,
    provider: input.provider,
    model: input.model,
    estimatedCost: estimateVideoCost(input),
  }
}

function statusUrl(provider: ProviderId, taskId: string, credentials: ProviderCredentials): string {
  const encoded = encodeURIComponent(taskId)
  if (credentials.statusBaseURL) return `${credentials.statusBaseURL.replace(/\/$/, '')}/${encoded}`
  if (provider === 'wan') return `${WAN_STATUS_URL}/${encoded}`
  if (provider === 'volcengine') return `${VOLCENGINE_TASK_URL}/${encoded}`
  return `${BIGMODEL_STATUS_URL}/${encoded}`
}

export async function getProviderVideoTaskStatus(
  provider: ProviderId,
  taskId: string,
  credentials: ProviderCredentials
): Promise<VideoTaskStatus> {
  if (!credentials.apiKey.trim()) throw new Error('缺少视频 Provider API Key')
  if (provider === 'agnes') {
    const status = await getVideoTaskStatus(credentials.apiKey, taskId)
    if (status.state !== 'done') return { state: 'PENDING' }
    if (!status.videoUrl || validateExternalHttpsUrl(status.videoUrl)) {
      return { state: 'FAILED', error: '视频 Provider 返回了不安全的成片地址' }
    }
    return { state: 'SUCCEEDED', videoUrl: status.videoUrl }
  }
  const raw = await requestJson('GET', statusUrl(provider, taskId, credentials), credentials.apiKey)
  return normalizeVideoStatusResponse(raw)
}
