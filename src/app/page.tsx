'use client'

import { useState, useCallback, useEffect } from 'react'
import ApiKeyModal from '@/components/ApiKeyModal'
import StylePresets from '@/components/StylePresets'
import WallpaperGallery, { type WallpaperItem } from '@/components/WallpaperGallery'
import LiveWallpaper from '@/components/LiveWallpaper'
import XpBar from '@/components/XpBar'
import PromptLibrary, { type SavedPrompt } from '@/components/PromptLibrary'
import TechniquePanel from '@/components/TechniquePanel'
import TopicPicker from '@/components/TopicPicker'
import { useLocalStorage } from '@/lib/useLocalStorage'
import { EMPTY_STATS, XP_REWARD, type XpStats } from '@/lib/experience'
import type { ImageProvider } from '@/lib/agnes'
import {
  loadGallery,
  putGalleryItem,
  deleteGalleryItem,
  clearGallery,
} from '@/lib/galleryStore'

const SIZES = [
  { label: '📱 手机 9:16', value: '1024x1920' },
  { label: '🖥️ 桌面 16:9', value: '1280x720' },
  { label: '⬛ 方形 1:1', value: '1024x1024' },
  { label: '🖼️ 竖屏 3:4', value: '1024x1366' },
]

const MODELS = [
  { id: 'agnes-image-2.1-flash', label: 'Agnes 2.1 Flash（推荐）' },
  { id: 'agnes-image-2.0-flash', label: 'Agnes 2.0 Flash' },
]

const COUNTS = [1, 2, 4]
const MAX_IMAGE_CONCURRENCY = 2

const QUALITIES = [
  { label: '🖼️ 高清', value: 'high', hint: '质量最高，最慢' },
  { label: '⚖️ 标准', value: 'medium', hint: '质量与速度均衡，推荐日常使用' },
  { label: '⚡ 快速', value: 'low', hint: '最快，避免超时' },
]

type Loading = 'idle' | 'prompt' | 'image'
type GenerationProgress = { done: number; total: number } | null
type ImageEngine = 'free' | 'hd' | 'local'

export default function Home() {
  const [apiKey, setApiKey] = useState('')
  const [imageProvider, setImageProvider] = useState<ImageProvider | null>(null)
  const [keyModalOpen, setKeyModalOpen] = useState(false)

  // 输入与生成参数
  const [input, setInput] = useState('')
  const [style, setStyle] = useState('')
  const [negativePrompt, setNegativePrompt] = useState('')
  const [size, setSize] = useState(SIZES[0].value)
  const [model, setModel] = useState(MODELS[0].id)
  const [count, setCount] = useState(1)
  const [quality, setQuality] = useState('medium')
  // 成本控制：'hd'=中转站付费高清；'free'=Agnes 免费草稿（默认省钱）
  const [imageEngine, setImageEngine] = useState<ImageEngine>('free')
  // 当前正在做动态壁纸的作品
  const [liveItem, setLiveItem] = useState<WallpaperItem | null>(null)

  const [enhancedPrompt, setEnhancedPrompt] = useState('')
  const [loading, setLoading] = useState<Loading>('idle')
  const [generationProgress, setGenerationProgress] =
    useState<GenerationProgress>(null)
  const [error, setError] = useState('')
  const [gallery, setGallery] = useState<WallpaperItem[]>([])

  // 持久化数据
  const [savedPrompts, setSavedPrompts] = useLocalStorage<SavedPrompt[]>(
    'agnes_prompt_library',
    []
  )
  const [stats, setStats] = useLocalStorage<XpStats>('agnes_xp', EMPTY_STATS)

  useEffect(() => {
    const saved = localStorage.getItem('agnes_api_key') || ''
    if (saved) setApiKey(saved)
    try {
      const p = JSON.parse(localStorage.getItem('agnes_image_provider') || 'null')
      if (p?.baseURL && p?.apiKey) {
        setImageProvider(p)
        if (p.kind === 'sd-webui') setImageEngine('local')
      }
    } catch {
      /* ignore */
    }
    if (!saved) setKeyModalOpen(true)
    // 恢复历史作品
    loadGallery().then((items) => {
      if (items.length) setGallery(items)
    })
  }, [])

  const addXp = useCallback(
    (patch: Partial<XpStats>, xp: number) =>
      setStats((prev) => ({
        ...prev,
        ...Object.fromEntries(
          Object.entries(patch).map(([k, v]) => [
            k,
            (prev[k as keyof XpStats] as number) + (v as number),
          ])
        ),
        xp: prev.xp + xp,
      })),
    [setStats]
  )

  // 调用 AI 优化提示词，返回英文 prompt
  const callEnhance = useCallback(async (): Promise<string> => {
    // 配置了中转站文本模型 → 用它（强模型更懂原作）；否则走 Agnes。
    // 文本模型的 Base URL / Key 若未单独填，则沿用图片那套。
    const providerTextBase =
      imageProvider?.kind === 'sd-webui'
        ? imageProvider.textBaseURL
        : imageProvider?.textBaseURL || imageProvider?.baseURL
    const providerTextKey =
      imageProvider?.kind === 'sd-webui'
        ? imageProvider.textApiKey
        : imageProvider?.textApiKey || imageProvider?.apiKey
    const textProvider =
      imageProvider?.textModel && providerTextBase && providerTextKey
        ? {
            baseURL: providerTextBase,
            apiKey: providerTextKey,
            model: imageProvider.textModel,
          }
        : undefined
    const res = await fetch('/api/generate-prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userInput: input, style, apiKey, textProvider }),
    })
    const data = await res.json()
    if (data.error) throw new Error(data.error)
    return data.prompt as string
  }, [input, style, apiKey, imageProvider])

  // 是否具备写提示词的能力：Agnes Key 或 中转站文本模型 二选一即可
  const canEnhance =
    !!apiKey ||
    !!(
      imageProvider?.textModel &&
      (imageProvider?.textBaseURL || imageProvider?.kind !== 'sd-webui') &&
      (imageProvider?.textApiKey || imageProvider?.kind !== 'sd-webui')
    )

  // 仅优化（让用户先编辑再生成）
  const handleEnhanceOnly = useCallback(async () => {
    if (!canEnhance) { setError('请先配置 API Key'); setKeyModalOpen(true); return }
    if (!input.trim()) { setError('请先输入描述'); return }
    setLoading('prompt'); setError('')
    try {
      setEnhancedPrompt(await callEnhance())
    } catch (e) {
      setError((e as Error).message)
    }
    setLoading('idle')
  }, [canEnhance, input, callEnhance])

  // 生成图片：优先用（可能已编辑的）优化词；没有则先自动优化
  const handleGenerate = useCallback(async () => {
    let prompt = enhancedPrompt.trim()
    if (!prompt) {
      // 需要先优化 → 需要 Agnes Key 或 中转站文本模型
      if (!canEnhance) { setError('请先配置 API Key'); setKeyModalOpen(true); return }
      if (!input.trim()) { setError('请输入描述，或在下方填写提示词'); return }
      setLoading('prompt'); setError('')
      try {
        prompt = await callEnhance()
        setEnhancedPrompt(prompt)
      } catch (e) {
        setError((e as Error).message); setLoading('idle'); return
      }
    }

    const useLocal = imageEngine === 'local' && imageProvider?.kind === 'sd-webui'
    const useHd = imageEngine === 'hd' && !!imageProvider && imageProvider.kind !== 'sd-webui'
    if (useLocal ? !imageProvider : useHd ? !imageProvider : !apiKey) {
      setError(
        useLocal
          ? '请先配置本地 Forge / A1111 接口'
          : useHd
            ? '请先配置高清图片接口'
            : '免费草稿需要 Agnes API Key'
      )
      setKeyModalOpen(true); return
    }

    setLoading('image'); setError('')
    setGenerationProgress({ done: 0, total: count })
    try {
      let nextIndex = 0
      const errors: string[] = []

      const generateOne = async (i: number) => {
        const res = await fetch('/api/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt, apiKey, size, model, negativePrompt, quality,
            imageProvider: useHd || useLocal ? imageProvider : undefined,
          }),
        })
        const data = await res.json().catch(() => null)
        if (!res.ok || data?.error) {
          const detail = data?.context
            ? `（模型：${data.context.model || 'unknown'}，画质：${data.context.quality || quality}）`
            : ''
          const message =
            data?.error ||
            `图片接口请求失败（HTTP ${res.status}）。如果等待很久后出现，请把画质调到「标准」或「快速」，数量先选 1。`
          throw new Error(
            `${message}${detail}`
          )
        }
        const item: WallpaperItem = {
          id: `${Date.now()}-${i}`,
          prompt,
          imageUrl: data.imageUrl,
          status: 'image',
        }
        setGallery((prev) => [item, ...prev])
        putGalleryItem(item)
        addXp({ images: 1 }, XP_REWARD.image)
      }

      const worker = async () => {
        while (nextIndex < count) {
          const i = nextIndex
          nextIndex += 1
          try {
            await generateOne(i)
          } catch (e) {
            errors.push(`第 ${i + 1} 张：${(e as Error).message}`)
          } finally {
            setGenerationProgress((prev) =>
              prev ? { ...prev, done: prev.done + 1 } : prev
            )
          }
        }
      }

      await Promise.all(
        Array.from(
          { length: Math.min(MAX_IMAGE_CONCURRENCY, count) },
          () => worker()
        )
      )

      if (errors.length) {
        setError(
          errors.length === count
            ? errors.join('\n')
            : `部分图片生成失败：${errors.join('；')}`
        )
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setGenerationProgress(null)
      setLoading('idle')
    }
  }, [apiKey, canEnhance, imageProvider, imageEngine, enhancedPrompt, input, callEnhance, count, size, model, negativePrompt, quality, addXp])

  // 删除 / 清空历史
  const handleDeleteItem = useCallback((id: string) => {
    setGallery((prev) => prev.filter((g) => g.id !== id))
    deleteGalleryItem(id)
  }, [])

  const handleClearHistory = useCallback(() => {
    setGallery([])
    clearGallery()
  }, [])

  // 提示词库操作
  const handleSavePrompt = useCallback(() => {
    const text = enhancedPrompt.trim() || input.trim()
    if (!text) return
    const title = (input.trim() || text).slice(0, 18)
    setSavedPrompts((prev) => [
      { id: Date.now().toString(), title, text, createdAt: Date.now() },
      ...prev,
    ])
    addXp({ prompts: 1 }, XP_REWARD.savePrompt)
  }, [enhancedPrompt, input, setSavedPrompts, addXp])

  const busy = loading !== 'idle'

  return (
    <main className="min-h-screen px-4 py-6 md:px-8">
      <ApiKeyModal
        open={keyModalOpen}
        onSaved={setApiKey}
        onProvider={setImageProvider}
        onClose={() => setKeyModalOpen(false)}
      />

      {liveItem?.imageUrl && (
        <LiveWallpaper
          imageUrl={liveItem.imageUrl}
          onExported={() => addXp({ videos: 1 }, XP_REWARD.video)}
          onClose={() => setLiveItem(null)}
        />
      )}

      {/* Header */}
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold md:text-2xl">
          <span className="text-neon-cyan">AI</span> 壁纸工坊
          <span className="ml-2 hidden text-sm text-gray-500 sm:inline">
            · Powered by Agnes AI
          </span>
        </h1>
        <button
          onClick={() => setKeyModalOpen(true)}
          className="text-sm text-gray-500 hover:text-neon-cyan"
        >
          ⚙️ 设置 Key
        </button>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_1fr] xl:grid-cols-[360px_1fr_300px]">
        {/* 左：控制台 */}
        <aside className="flex flex-col gap-4">
          <XpBar stats={stats} />

          <div className="rounded-2xl border border-gray-800 bg-gray-900/50 p-4">
            <label className="mb-2 block text-sm text-gray-400">描述你想要的壁纸</label>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="例：火影忍者鸣人和佐助对峙，能量光环，震撼"
              rows={3}
              className="mb-3 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white focus:border-neon-cyan focus:outline-none"
            />

            <TopicPicker onPick={setInput} />

            <p className="mb-1.5 text-xs text-gray-500">风格预设</p>
            <div className="mb-4">
              <StylePresets onSelect={setStyle} active={style} />
            </div>

            {/* 高级参数 */}
            <div className="mb-3">
              <p className="mb-1.5 text-xs text-gray-500">尺寸比例</p>
              <div className="flex flex-wrap gap-1.5">
                {SIZES.map((s) => (
                  <button
                    key={s.value}
                    onClick={() => setSize(s.value)}
                    className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                      size === s.value
                        ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
                        : 'border-gray-700 text-gray-400 hover:border-gray-500'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-3">
              <p className="mb-1.5 text-xs text-gray-500">
                画质档 <span className="text-gray-600">（超时就调低一档）</span>
              </p>
              <div className="flex gap-1.5">
                {QUALITIES.map((qq) => (
                  <button
                    key={qq.value}
                    onClick={() => setQuality(qq.value)}
                    title={qq.hint}
                    className={`flex-1 rounded-lg border px-2 py-1 text-xs transition ${
                      quality === qq.value
                        ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
                        : 'border-gray-700 text-gray-400 hover:border-gray-500'
                    }`}
                  >
                    {qq.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 成本控制：免费草稿 / 本地显卡 / 付费高清 */}
            {imageProvider && (
              <div className="mb-3">
                <p className="mb-1.5 text-xs text-gray-500">
                  出图引擎 <span className="text-gray-600">（省钱：先用免费调好再出高清）</span>
                </p>
                <div className="flex gap-1.5">
                  {imageProvider.kind !== 'sd-webui' && (
                    <>
                      <button
                        onClick={() => setImageEngine('free')}
                        disabled={!apiKey}
                        title={apiKey ? '用免费的 Agnes 出草稿，不花钱' : '需先配置 Agnes Key'}
                        className={`flex-1 rounded-lg border px-2 py-1.5 text-xs transition disabled:opacity-40 ${
                          imageEngine === 'free'
                            ? 'border-green-500 bg-green-500/10 text-green-300'
                            : 'border-gray-700 text-gray-400 hover:border-gray-500'
                        }`}
                      >
                        💰 免费草稿
                      </button>
                      <button
                        onClick={() => setImageEngine('hd')}
                        title={`用中转站 ${imageProvider.model} 出高清`}
                        className={`flex-1 rounded-lg border px-2 py-1.5 text-xs transition ${
                          imageEngine === 'hd'
                            ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
                            : 'border-gray-700 text-gray-400 hover:border-gray-500'
                        }`}
                      >
                        ⚡ 高清 (¥)
                      </button>
                    </>
                  )}
                  {imageProvider.kind === 'sd-webui' && (
                    <>
                      <button
                        onClick={() => setImageEngine('local')}
                        title="调用本机 Forge / A1111，用 GTX 1060 出图"
                        className={`flex-1 rounded-lg border px-2 py-1.5 text-xs transition ${
                          imageEngine === 'local'
                            ? 'border-green-500 bg-green-500/10 text-green-300'
                            : 'border-gray-700 text-gray-400 hover:border-gray-500'
                        }`}
                      >
                        🖥️ 本地显卡
                      </button>
                      <button
                        onClick={() => setImageEngine('free')}
                        disabled={!apiKey}
                        title={apiKey ? '用免费的 Agnes 出草稿' : '需先配置 Agnes Key'}
                        className={`flex-1 rounded-lg border px-2 py-1.5 text-xs transition disabled:opacity-40 ${
                          imageEngine === 'free'
                            ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
                            : 'border-gray-700 text-gray-400 hover:border-gray-500'
                        }`}
                      >
                        💰 免费草稿
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="mb-3 flex gap-3">
              <div className="flex-1">
                <p className="mb-1.5 text-xs text-gray-500">模型</p>
                {imageProvider ? (
                  <div
                    className={`truncate rounded-lg border px-2 py-1.5 text-xs ${
                      imageEngine === 'hd'
                        ? 'border-green-500/40 bg-green-500/10 text-green-300'
                        : 'border-gray-700 bg-gray-900 text-gray-500'
                    }`}
                    title={`图片接口：${imageProvider.baseURL}`}
                  >
                    {imageEngine === 'local'
                      ? `🖥️ 本地 · ${imageProvider.model}`
                      : imageEngine === 'hd'
                        ? `⚡ 高清 · ${imageProvider.model}`
                        : '💰 免费 · Agnes flash'}
                  </div>
                ) : (
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full rounded-lg border border-gray-700 bg-gray-900 px-2 py-1.5 text-xs text-gray-200 focus:border-neon-cyan focus:outline-none"
                  >
                    {MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <p className="mb-1.5 text-xs text-gray-500">数量</p>
                <div className="flex gap-1">
                  {COUNTS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setCount(c)}
                      className={`w-8 rounded-lg border py-1.5 text-xs transition ${
                        count === c
                          ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
                          : 'border-gray-700 text-gray-400 hover:border-gray-500'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mb-4">
              <p className="mb-1.5 text-xs text-gray-500">负面提示词（不想出现的内容）</p>
              <textarea
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                placeholder="low quality, blurry, deformed…（可从右侧技巧面板一键填入）"
                rows={2}
                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs text-gray-300 focus:border-neon-purple focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleGenerate}
                disabled={busy}
                className="flex-1 rounded-lg bg-gradient-to-r from-neon-cyan to-neon-purple px-4 py-3 text-sm font-semibold text-black disabled:opacity-40"
              >
                {loading === 'prompt' && '优化提示词…'}
                {loading === 'image' &&
                  (generationProgress
                    ? `生成壁纸… ${generationProgress.done}/${generationProgress.total}`
                    : '生成壁纸…')}
                {loading === 'idle' && `🎨 生成壁纸${count > 1 ? ` ×${count}` : ''}`}
              </button>
              <button
                onClick={handleEnhanceOnly}
                disabled={busy}
                className="rounded-lg border border-gray-700 px-3 py-3 text-sm text-gray-300 transition hover:border-neon-cyan hover:text-neon-cyan disabled:opacity-40"
                title="只优化提示词，让你先编辑再生成"
              >
                ✨ 优化
              </button>
            </div>
            {error && (
              <p className="mt-2 whitespace-pre-line text-sm text-red-400">{error}</p>
            )}
          </div>

          {/* 可编辑的优化提示词 */}
          {enhancedPrompt && (
            <div className="rounded-2xl border border-gray-800 bg-gray-900/50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-medium text-gray-300">
                  ✏️ 优化后的提示词（可手动编辑）
                </p>
                <button
                  onClick={() => setEnhancedPrompt('')}
                  className="text-xs text-gray-600 hover:text-red-400"
                >
                  清空
                </button>
              </div>
              <textarea
                value={enhancedPrompt}
                onChange={(e) => setEnhancedPrompt(e.target.value)}
                rows={5}
                className="mb-2 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs leading-relaxed text-gray-200 focus:border-neon-cyan focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleGenerate}
                  disabled={busy}
                  className="flex-1 rounded-lg bg-neon-cyan/90 px-3 py-2 text-xs font-semibold text-black transition hover:bg-neon-cyan disabled:opacity-40"
                >
                  🔄 用这段重新生成
                </button>
                <button
                  onClick={() => navigator.clipboard?.writeText(enhancedPrompt)}
                  title="复制提示词到剪贴板"
                  className="rounded-lg border border-gray-700 px-3 py-2 text-xs text-gray-300 transition hover:border-neon-cyan hover:text-neon-cyan"
                >
                  📋 复制
                </button>
                <button
                  onClick={handleSavePrompt}
                  className="rounded-lg border border-gray-700 px-3 py-2 text-xs text-gray-300 transition hover:border-neon-cyan hover:text-neon-cyan"
                >
                  ⭐ 存入词库
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* 中：画廊 */}
        <section className="min-h-[300px]">
          {gallery.length === 0 ? (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-800 text-center">
              <p className="text-4xl">🖼️</p>
              <p className="mt-3 text-sm text-gray-500">
                还没有作品。在左侧描述你的创意，点「生成壁纸」开始创作。
              </p>
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm text-gray-400">
                  作品 <span className="text-gray-600">({gallery.length}) · 自动保存</span>
                </p>
                <button
                  onClick={handleClearHistory}
                  className="text-xs text-gray-600 hover:text-red-400"
                >
                  🗑 清空历史
                </button>
              </div>
              <WallpaperGallery
                items={gallery}
                onLive={setLiveItem}
                onDelete={handleDeleteItem}
                onReuse={(p) => setEnhancedPrompt(p)}
              />
            </>
          )}
        </section>

        {/* 右：技巧 + 词库 */}
        <aside className="flex flex-col gap-4">
          <TechniquePanel
            onInsertModifier={(v) => {
              setEnhancedPrompt((prev) => (prev.trim() ? `${prev}, ${v}` : v))
              addXp({}, XP_REWARD.useTechnique)
            }}
            onAddNegative={(v) =>
              setNegativePrompt((prev) => (prev.trim() ? `${prev}, ${v}` : v))
            }
            onApplyExample={(t) => setEnhancedPrompt(t)}
          />
          <PromptLibrary
            items={savedPrompts}
            onUse={(t) => setEnhancedPrompt(t)}
            onDelete={(id) =>
              setSavedPrompts((prev) => prev.filter((p) => p.id !== id))
            }
          />
        </aside>
      </div>

      <footer className="mt-8 text-center text-xs text-gray-600">
        API 由 Agnes AI 提供 · 你的 Key 与数据仅存于本地浏览器
      </footer>
    </main>
  )
}
