import type { ReferenceImage } from '@/lib/providers/types'

export type ImageStyle = 'cinematic-real'
export type DirectorPresetId = 'stable-motion' | 'cinematic-camera' | 'energy-burst'

export interface ImagePromptInput {
  subject: string
  style: ImageStyle
  hardConstraints: string
  references: ReferenceImage[]
}

export interface DirectorInput {
  preset: DirectorPresetId
  subjectMotion: string
  cameraMotion: string
  environmentMotion: string
  rhythm: string
  negative: string
}

export interface DirectorPreset {
  id: DirectorPresetId
  label: string
  description: string
  subjectMotion: string
  cameraMotion: string
  environmentMotion: string
  rhythm: string
}
