export type ProviderId = 'wan' | 'volcengine' | 'bigmodel' | 'agnes' | 'openai'

export type ReferenceRole = 'identity' | 'outfit' | 'scene'
export type ReferenceKind = 'anime' | 'generated' | 'realPerson'
export type VideoResolution = '480p' | '720p' | '1080p'
export type AspectRatio = '9:16' | '16:9' | '1:1'

export interface ReferenceImage {
  id: string
  role: ReferenceRole
  dataUrl: string
  name: string
  kind: ReferenceKind
}

export interface ProviderCredentials {
  apiKey: string
  baseURL?: string
  statusBaseURL?: string
}

export interface CostEstimate {
  amountCny: number | null
  isEstimate: true
  pricedAt: string
  note?: string
}

export interface ImageCostInput {
  provider: ProviderId
  model: string
  count: number
}

export interface ImageGenerationRequest {
  provider: ProviderId
  model: string
  prompt: string
  size: string
  quality: 'draft' | 'quality'
  references: ReferenceImage[]
}

export interface ImageGenerationResult {
  imageUrl: string
  provider: ProviderId
  model: string
  estimatedCost: CostEstimate
  durationMs: number
}

export interface ImageCandidate {
  id: string
  status: 'PENDING' | 'SUCCEEDED' | 'FAILED'
  prompt: string
  imageUrl?: string
  provider?: ProviderId
  model?: string
  estimatedCost?: CostEstimate
  durationMs?: number
  error?: string
}

export interface VideoCostInput {
  provider: ProviderId
  model: string
  durationSeconds: number
  resolution: VideoResolution
  hasAudio: boolean
}

export interface VideoCapabilityInput extends VideoCostInput {
  aspectRatio: AspectRatio
  referenceKind: ReferenceKind
}

export interface VideoGenerationRequest extends VideoCapabilityInput {
  prompt: string
  imageUrl: string
}

export interface VideoCapabilities {
  aspectRatios: AspectRatio[]
  resolutions: VideoResolution[]
  minDurationSeconds: number
  maxDurationSeconds: number
  supportsAudio: boolean
  supportsFirstFrame: boolean
  supportsLastFrame: boolean
  supportsRealPersonReference: boolean
}

export type VideoTaskState = 'PENDING' | 'SUCCEEDED' | 'FAILED'

export interface VideoTask {
  taskId: string
  provider: ProviderId
  model: string
  estimatedCost: CostEstimate
}

export interface VideoTaskStatus {
  state: VideoTaskState
  videoUrl?: string
  error?: string
  actualCostCny?: number
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details?: unknown
  }
}
