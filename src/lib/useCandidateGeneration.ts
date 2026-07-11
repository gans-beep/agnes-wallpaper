'use client'

import { useCallback, useState } from 'react'
import type { StudioProviderSettings } from './providerSettings'
import { describeImageGenerationError } from './generationErrors'
import { buildImagePrompt } from './prompts/buildImagePrompt'
import type { ImageCandidate, ReferenceImage } from './providers/types'

const CANDIDATE_COUNT = 4
const MAX_CONCURRENCY = 2

export function useCandidateGeneration({
  settings,
  references,
  subject,
  hardConstraints,
  imagePrompt,
}: {
  settings: StudioProviderSettings
  references: ReferenceImage[]
  subject: string
  hardConstraints: string
  imagePrompt?: string
}) {
  const [candidates, setCandidates] = useState<ImageCandidate[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState('')

  const generateCandidates = useCallback(async () => {
    if (!subject.trim()) {
      setError('请先填写这一条内容的画面创意')
      return
    }
    if (!settings.imageApiKey.trim()) {
      setError('请展开 Provider 设置并填写图片 API Key')
      return
    }

    const prompt = imagePrompt?.trim() || buildImagePrompt({
      subject,
      style: 'cinematic-real',
      hardConstraints,
      references,
    })
    const ids = Array.from(
      { length: CANDIDATE_COUNT },
      (_, index) => `${Date.now()}-${index}`
    )
    setCandidates(ids.map((id) => ({ id, prompt, status: 'PENDING' })))
    setSelectedId(null)
    setIsGenerating(true)
    setError('')

    let nextIndex = 0
    const worker = async () => {
      while (nextIndex < ids.length) {
        const id = ids[nextIndex++]
        try {
          const response = await fetch('/api/generate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              provider: settings.imageProvider,
              model: settings.imageModel,
              prompt,
              size: '1024x1920',
              quality: 'draft',
              references,
              credentials: {
                apiKey: settings.imageApiKey,
                baseURL: settings.imageBaseURL || undefined,
              },
            }),
          })
          const data = await response.json().catch(() => null)
          if (!response.ok || !data?.imageUrl) {
            throw new Error(data?.error || `图片请求失败（HTTP ${response.status}）`)
          }
          setCandidates((items) =>
            items.map((item) =>
              item.id === id
                ? {
                    ...item,
                    status: 'SUCCEEDED',
                    imageUrl: data.imageUrl,
                    provider: data.provider,
                    model: data.model,
                    estimatedCost: data.estimatedCost,
                    durationMs: data.durationMs,
                  }
                : item
            )
          )
        } catch (reason) {
          setCandidates((items) =>
            items.map((item) =>
              item.id === id
                ? {
                    ...item,
                    status: 'FAILED',
                    error: describeImageGenerationError({
                      message: (reason as Error).message,
                      provider: settings.imageProvider,
                      model: settings.imageModel,
                      baseURL: settings.imageBaseURL,
                    }),
                  }
                : item
            )
          )
        }
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(MAX_CONCURRENCY, ids.length) }, worker)
    )
    setIsGenerating(false)
  }, [subject, hardConstraints, references, settings, imagePrompt])

  return {
    candidates,
    selectedId,
    selected: candidates.find((item) => item.id === selectedId) || null,
    isGenerating,
    error,
    setError,
    setSelectedId,
    generateCandidates,
  }
}
