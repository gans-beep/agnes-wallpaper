'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import CandidateGrid from '@/components/CandidateGrid'
import ProductionGallery from '@/components/ProductionGallery'
import ProviderSettings from '@/components/ProviderSettings'
import PromptOptimizer from '@/components/PromptOptimizer'
import ReferenceInputs from '@/components/ReferenceInputs'
import VideoDirector from '@/components/VideoDirector'
import { estimateImageCost } from '@/lib/providers/catalog'
import { buildImagePrompt } from '@/lib/prompts/buildImagePrompt'
import { resolveImagePrompt } from '@/lib/prompts/resolveImagePrompt'
import type { ReferenceImage } from '@/lib/providers/types'
import {
  DEFAULT_PROVIDER_SETTINGS,
  type StudioProviderSettings,
} from '@/lib/providerSettings'
import { loadReferenceImages, saveReferenceImages } from '@/lib/referenceStore'
import { useCandidateGeneration } from '@/lib/useCandidateGeneration'
import { useLocalStorage } from '@/lib/useLocalStorage'
import { useVideoGeneration } from '@/lib/useVideoGeneration'
import { migrateLegacyProviderSettings } from '@/lib/migrateProviderSettings'

const CANDIDATE_COUNT = 4

export default function Home() {
  const [settings, setSettings] = useLocalStorage<StudioProviderSettings>(
    'agnes_studio_providers',
    DEFAULT_PROVIDER_SETTINGS
  )
  const [subject, setSubject] = useState('')
  const [hardConstraints, setHardConstraints] = useState('')
  const [editedImagePrompt, setEditedImagePrompt] = useState('')
  const [references, setReferences] = useState<ReferenceImage[]>([])

  useEffect(() => {
    loadReferenceImages().then(setReferences)
  }, [])

  useEffect(() => {
    if (localStorage.getItem('agnes_studio_providers')) return
    const migrated = migrateLegacyProviderSettings({
      agnesApiKey: localStorage.getItem('agnes_api_key'),
      imageProviderJson: localStorage.getItem('agnes_image_provider'),
    })
    if (migrated) setSettings(migrated)
  }, [setSettings])

  const updateReferences = useCallback((next: ReferenceImage[]) => {
    setReferences(next)
    saveReferenceImages(next)
  }, [])

  const batchEstimate = useMemo(
    () =>
      estimateImageCost({
        provider: settings.imageProvider,
        model: settings.imageModel,
        count: CANDIDATE_COUNT,
      }),
    [settings.imageProvider, settings.imageModel]
  )
  const generatedImagePrompt = useMemo(
    () => buildImagePrompt({
      subject,
      style: 'cinematic-real',
      hardConstraints,
      references,
    }),
    [subject, hardConstraints, references]
  )
  const effectiveImagePrompt = useMemo(
    () => resolveImagePrompt({ generatedPrompt: generatedImagePrompt, editedPrompt: editedImagePrompt }),
    [generatedImagePrompt, editedImagePrompt]
  )

  const {
    candidates,
    selectedId,
    selected,
    isGenerating,
    error,
    setError,
    setSelectedId,
    generateCandidates,
  } = useCandidateGeneration({
    settings,
    references,
    subject,
    hardConstraints,
    imagePrompt: effectiveImagePrompt,
  })
  const video = useVideoGeneration(settings)
  const identityKind =
    references.find((reference) => reference.role === 'identity')?.kind || 'generated'

  return (
    <main className="min-h-screen bg-dark-bg px-4 py-5 text-gray-100 md:px-8">
      <header className="mx-auto mb-5 flex max-w-7xl items-center justify-between gap-4 border-b border-gray-900 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan">Content Studio</p>
          <h1 className="mt-1 text-xl font-semibold md:text-2xl">动漫真人化短视频工作台</h1>
        </div>
        <div className="text-right text-xs text-gray-500">
          <p>图片精选漏斗</p>
          <p className="mt-1 text-gray-300">4 张候选 → 1 张首帧</p>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-5">
        <ProviderSettings value={settings} onChange={setSettings} />

        <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
          <aside className="space-y-5 rounded-lg border border-gray-800 bg-gray-900/40 p-4">
            <section aria-labelledby="brief-heading">
              <h2 id="brief-heading" className="text-sm font-semibold text-white">创作简报</h2>
              <label className="mt-3 block">
                <span className="mb-1 block text-xs text-gray-500">画面创意</span>
                <textarea
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  rows={4}
                  placeholder="例：一名年轻忍者站在雨夜屋顶，正面半身，准备迎战，电影真人质感"
                  className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-sm leading-relaxed text-white focus:border-neon-cyan focus:outline-none"
                />
              </label>
              <label className="mt-3 block">
                <span className="mb-1 block text-xs text-gray-500">不可变更的角色特征</span>
                <textarea
                  value={hardConstraints}
                  onChange={(event) => setHardConstraints(event.target.value)}
                  rows={3}
                  placeholder="发型、服装颜色、脸部标记、武器等硬约束"
                  className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-xs leading-relaxed text-gray-200 focus:border-neon-cyan focus:outline-none"
                />
              </label>
              <PromptOptimizer
                generatedPrompt={generatedImagePrompt}
                value={editedImagePrompt}
                onChange={setEditedImagePrompt}
                onOptimize={() => setEditedImagePrompt(generatedImagePrompt)}
              />
            </section>

            <ReferenceInputs images={references} onChange={updateReferences} onError={setError} />

            <div className="border-t border-gray-800 pt-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="text-gray-500">本轮预计成本</span>
                <span className="font-medium text-gray-200">
                  {batchEstimate.amountCny == null
                    ? '价格未知'
                    : `约 ¥${batchEstimate.amountCny.toFixed(2)}`}
                </span>
              </div>
              <button
                type="button"
                onClick={generateCandidates}
                disabled={isGenerating}
                className="w-full rounded bg-neon-cyan px-4 py-3 text-sm font-semibold text-black transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isGenerating ? '正在生成候选…' : '生成 4 张候选首帧'}
              </button>
              {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
            </div>
          </aside>

          <section aria-labelledby="candidate-heading">
            <div className="mb-3 flex items-end justify-between gap-4">
              <div>
                <h2 id="candidate-heading" className="text-sm font-semibold text-white">2. 选择视频首帧</h2>
                <p className="mt-1 text-xs text-gray-500">只把最满意的一张送去视频模型，减少无效消耗。</p>
              </div>
              {selected && <span className="text-xs text-neon-cyan">已选候选</span>}
            </div>
            <CandidateGrid items={candidates} selectedId={selectedId} onSelect={(item) => setSelectedId(item.id)} />
            {selected && (
              <VideoDirector
                candidate={selected}
                settings={settings}
                referenceKind={identityKind}
                isSubmitting={video.isSubmitting}
                onSubmit={(request) => video.createVideo(request, selected)}
              />
            )}
            {video.error && <p role="alert" className="mt-3 text-sm text-red-300">{video.error}</p>}
          </section>
        </div>
        <ProductionGallery items={video.items} onDelete={video.removeItem} />
      </div>
    </main>
  )
}
