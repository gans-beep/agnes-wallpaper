import type {
  CostEstimate,
  ImageCostInput,
  ProviderId,
  VideoCapabilities,
  VideoCapabilityInput,
  VideoCostInput,
} from './types'

const PRICED_AT = '2026-07-11'

const imagePrices: Record<string, number> = {
  'wan:wan2.7-image': 0.2,
  'wan:wan2.7-image-pro': 0.5,
  'wan:wan2.6-image': 0.2,
  'volcengine:doubao-seedream-5-0-pro': 0.3,
  'volcengine:doubao-seedream-5-0-lite': 0.22,
  'volcengine:doubao-seedream-4-5': 0.25,
  'volcengine:doubao-seedream-4-0': 0.2,
}

const videoCapabilities: Record<string, VideoCapabilities> = {
  'wan:wan2.6-i2v-flash': {
    aspectRatios: ['9:16', '16:9'],
    resolutions: ['720p', '1080p'],
    minDurationSeconds: 5,
    maxDurationSeconds: 10,
    supportsAudio: true,
    supportsFirstFrame: true,
    supportsLastFrame: false,
    supportsRealPersonReference: true,
  },
  'wan:wan2.7-i2v': {
    aspectRatios: ['9:16', '16:9'],
    resolutions: ['720p', '1080p'],
    minDurationSeconds: 5,
    maxDurationSeconds: 10,
    supportsAudio: true,
    supportsFirstFrame: true,
    supportsLastFrame: false,
    supportsRealPersonReference: true,
  },
  'volcengine:doubao-seedance-1-5-pro': {
    aspectRatios: ['9:16', '16:9', '1:1'],
    resolutions: ['480p', '720p', '1080p'],
    minDurationSeconds: 4,
    maxDurationSeconds: 12,
    supportsAudio: true,
    supportsFirstFrame: true,
    supportsLastFrame: true,
    supportsRealPersonReference: true,
  },
  'volcengine:doubao-seedance-2-0': {
    aspectRatios: ['9:16', '16:9', '1:1'],
    resolutions: ['480p', '720p', '1080p'],
    minDurationSeconds: 4,
    maxDurationSeconds: 15,
    supportsAudio: true,
    supportsFirstFrame: true,
    supportsLastFrame: true,
    supportsRealPersonReference: false,
  },
  'bigmodel:cogvideox-3': {
    aspectRatios: ['9:16', '16:9'],
    resolutions: ['720p', '1080p'],
    minDurationSeconds: 5,
    maxDurationSeconds: 10,
    supportsAudio: true,
    supportsFirstFrame: true,
    supportsLastFrame: true,
    supportsRealPersonReference: true,
  },
  'agnes:agnes-video-v2.0': {
    aspectRatios: ['9:16'],
    resolutions: ['720p'],
    minDurationSeconds: 5,
    maxDurationSeconds: 10,
    supportsAudio: false,
    supportsFirstFrame: true,
    supportsLastFrame: false,
    supportsRealPersonReference: true,
  },
}

function key(provider: ProviderId, model: string): string {
  return `${provider}:${model}`
}

function estimate(amountCny: number | null, note?: string): CostEstimate {
  return {
    amountCny: amountCny == null ? null : Math.round(amountCny * 100) / 100,
    isEstimate: true,
    pricedAt: PRICED_AT,
    ...(note ? { note } : {}),
  }
}

export function estimateImageCost(input: ImageCostInput): CostEstimate {
  const unitPrice = imagePrices[key(input.provider, input.model)]
  if (unitPrice == null) return estimate(null, '该模型未配置公开单价')
  return estimate(unitPrice * Math.max(0, input.count))
}

export function estimateVideoCost(input: VideoCostInput): CostEstimate {
  const seconds = Math.max(0, input.durationSeconds)

  if (input.provider === 'wan' && input.model === 'wan2.6-i2v-flash') {
    const perSecond = input.resolution === '1080p'
      ? input.hasAudio ? 0.5 : 0.25
      : input.hasAudio ? 0.3 : 0.15
    return estimate(seconds * perSecond)
  }

  if (input.provider === 'wan' && input.model === 'wan2.7-i2v') {
    return estimate(seconds * (input.resolution === '1080p' ? 1 : 0.6))
  }

  if (input.provider === 'volcengine' && input.model === 'doubao-seedance-1-5-pro') {
    const fiveSecondPrices = input.hasAudio
      ? { '480p': 0.8, '720p': 1.73, '1080p': 3.89 }
      : { '480p': 0.4, '720p': 0.86, '1080p': 1.94 }
    return estimate((fiveSecondPrices[input.resolution] / 5) * seconds)
  }

  if (input.provider === 'volcengine' && input.model === 'doubao-seedance-2-0') {
    const fiveSecondPrices = { '480p': 2.31, '720p': 4.97, '1080p': 12.39 }
    return estimate((fiveSecondPrices[input.resolution] / 5) * seconds)
  }

  if (input.provider === 'bigmodel' && input.model === 'cogvideox-3') {
    return estimate(1, '官方按次标价，具体规格以账单为准')
  }

  return estimate(null, '该模型未配置公开单价')
}

export function getVideoCapabilities(
  provider: ProviderId,
  model: string
): VideoCapabilities | null {
  return videoCapabilities[key(provider, model)] || null
}

export function getVideoCapabilityIssues(input: VideoCapabilityInput): string[] {
  const capabilities = getVideoCapabilities(input.provider, input.model)
  if (!capabilities) return ['未知视频模型，无法验证能力']

  const issues: string[] = []
  if (!capabilities.aspectRatios.includes(input.aspectRatio)) {
    issues.push(`该模型不支持 ${input.aspectRatio} 比例`)
  }
  if (!capabilities.resolutions.includes(input.resolution)) {
    issues.push(`该模型不支持 ${input.resolution} 分辨率`)
  }
  if (
    input.durationSeconds < capabilities.minDurationSeconds ||
    input.durationSeconds > capabilities.maxDurationSeconds
  ) {
    issues.push(
      `该模型仅支持 ${capabilities.minDurationSeconds}–${capabilities.maxDurationSeconds} 秒视频`
    )
  }
  if (input.hasAudio && !capabilities.supportsAudio) {
    issues.push('该模型不支持生成音频')
  }
  if (input.referenceKind === 'realPerson' && !capabilities.supportsRealPersonReference) {
    issues.push('Seedance 2.0 不支持直接上传含真人人脸的参考素材')
  }
  return issues
}
