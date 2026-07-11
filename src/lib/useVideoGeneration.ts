'use client'

import { useCallback, useEffect, useState } from 'react'
import type { StudioProviderSettings } from './providerSettings'
import {
  deleteGalleryItem,
  loadGallery,
  putGalleryItem,
  type ProductionItem,
} from './galleryStore'
import type { ImageCandidate, VideoGenerationRequest } from './providers/types'

const POLL_INTERVAL_MS = 10_000
const MAX_POLL_ATTEMPTS = 60

export function useVideoGeneration(settings: StudioProviderSettings) {
  const [items, setItems] = useState<ProductionItem[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    loadGallery().then(setItems)
  }, [])

  const patchItem = useCallback((id: string, patch: Partial<ProductionItem>) => {
    setItems((current) => {
      const next = current.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      )
      const updated = next.find((item) => item.id === id)
      if (updated) putGalleryItem(updated)
      return next
    })
  }, [])

  const createVideo = useCallback(async (
    request: VideoGenerationRequest,
    candidate: ImageCandidate
  ) => {
    if (!candidate.imageUrl || isSubmitting) return
    const id = `${Date.now()}-video`
    const item: ProductionItem = {
      id,
      prompt: candidate.prompt,
      imageUrl: candidate.imageUrl,
      status: 'VIDEO_PENDING',
      provider: request.provider,
      model: request.model,
      createdAt: Date.now(),
    }
    setItems((current) => [item, ...current])
    await putGalleryItem(item)
    setIsSubmitting(true)
    setError('')

    const credentials = {
      apiKey: settings.videoApiKey,
      baseURL: settings.videoBaseURL || undefined,
      statusBaseURL: settings.videoStatusBaseURL || undefined,
    }

    try {
      const createResponse = await fetch('/api/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          ...request,
          credentials,
        }),
      })
      const created = await createResponse.json().catch(() => null)
      if (!createResponse.ok || !created?.taskId) {
        throw new Error(created?.error || `视频任务创建失败（HTTP ${createResponse.status}）`)
      }
      patchItem(id, { estimatedCost: created.estimatedCost })

      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
        const statusResponse = await fetch('/api/generate-video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'status',
            provider: request.provider,
            model: request.model,
            taskId: created.taskId,
            credentials,
          }),
        })
        const status = await statusResponse.json().catch(() => null)
        if (!statusResponse.ok) {
          throw new Error(status?.error || `查询视频任务失败（HTTP ${statusResponse.status}）`)
        }
        if (status?.state === 'SUCCEEDED' && status.videoUrl) {
          patchItem(id, {
            status: 'VIDEO_SUCCEEDED',
            videoUrl: status.videoUrl,
            actualCostCny: status.actualCostCny,
          })
          return
        }
        if (status?.state === 'FAILED') {
          throw new Error(status.error || '视频生成失败')
        }
      }
      throw new Error('视频生成超过 10 分钟，任务可能仍在 Provider 后台运行')
    } catch (reason) {
      const message = (reason as Error).message
      patchItem(id, { status: 'FAILED', error: message })
      setError(message)
    } finally {
      setIsSubmitting(false)
    }
  }, [isSubmitting, patchItem, settings])

  const removeItem = useCallback(async (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id))
    await deleteGalleryItem(id)
  }, [])

  return { items, isSubmitting, error, createVideo, removeItem }
}
