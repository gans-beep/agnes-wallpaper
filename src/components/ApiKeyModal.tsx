'use client'

import { useState, useEffect } from 'react'
import type { ImageProvider } from '@/lib/agnes'

const STORAGE_KEY = 'agnes_api_key'
const PROVIDER_KEY = 'agnes_image_provider'

export default function ApiKeyModal({
  open,
  platformKey,
  onSaved,
  onProvider,
  onClose,
}: {
  open: boolean
  /** 服务端已托管平台 Key：用户可以不填自己的 Key */
  platformKey?: boolean
  onSaved: (key: string) => void
  onProvider: (p: ImageProvider | null) => void
  onClose: () => void
}) {
  const [key, setKey] = useState('')
  // 高质量图片接口（OpenAI 兼容中转站，可选）
  const [imgBase, setImgBase] = useState('')
  const [imgKey, setImgKey] = useState('')
  const [imgModel, setImgModel] = useState('flux-schnell')
  const [textModel, setTextModel] = useState('gpt-4o')
  const [textBase, setTextBase] = useState('')
  const [textKey, setTextKey] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)

  useEffect(() => {
    if (!open) return
    setKey(localStorage.getItem(STORAGE_KEY) || '')
    try {
      const p = JSON.parse(localStorage.getItem(PROVIDER_KEY) || 'null')
      if (p) {
        setImgBase(p.baseURL || '')
        setImgKey(p.apiKey || '')
        setImgModel(p.model || 'flux-schnell')
        setTextModel(p.textModel || 'gpt-4o')
        setTextBase(p.textBaseURL || '')
        setTextKey(p.textApiKey || '')
        setShowAdvanced(true)
      }
    } catch {
      /* ignore */
    }
  }, [open])

  const handleSave = () => {
    const trimmed = key.trim()
    localStorage.setItem(STORAGE_KEY, trimmed)
    onSaved(trimmed)

    let provider: ImageProvider | null = null
    if (imgBase.trim() && imgKey.trim()) {
      provider = {
        baseURL: imgBase.trim().replace(/\/+$/, ''),
        apiKey: imgKey.trim(),
        model: imgModel.trim() || 'flux-schnell',
        textModel: textModel.trim() || undefined,
        textBaseURL: textBase.trim().replace(/\/+$/, '') || undefined,
        textApiKey: textKey.trim() || undefined,
      }
      localStorage.setItem(PROVIDER_KEY, JSON.stringify(provider))
    } else {
      localStorage.removeItem(PROVIDER_KEY)
    }
    onProvider(provider)
    onClose()
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-[26rem] overflow-y-auto rounded-2xl border border-neon-cyan/30 bg-dark-bg p-6 glow"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-2 text-lg font-bold text-neon-cyan">⚙️ 配置 API Key</h2>
        {platformKey ? (
          <p className="mb-3 text-sm text-gray-400">
            ✅ 本站已托管 Key，可直接使用（有每日免费额度）。填入自己的{' '}
            <a
              href="https://platform.agnes-ai.com"
              target="_blank"
              className="text-neon-cyan underline"
            >
              Agnes Key
            </a>{' '}
            则不受额度限制。
          </p>
        ) : (
          <p className="mb-3 text-sm text-gray-400">
            在{' '}
            <a
              href="https://platform.agnes-ai.com"
              target="_blank"
              className="text-neon-cyan underline"
            >
              platform.agnes-ai.com
            </a>{' '}
            免费获取 Agnes Key（用于提示词优化和免费出图，不用绑卡）。
          </p>
        )}
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={platformKey ? 'Agnes API Key（可留空，用本站额度）' : 'Agnes API Key'}
          className="mb-4 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white focus:border-neon-cyan focus:outline-none"
        />

        {/* 高质量图片接口（可选） */}
        <button
          onClick={() => setShowAdvanced((v) => !v)}
          className="mb-2 flex w-full items-center justify-between text-left text-sm text-gray-300 hover:text-neon-cyan"
        >
          <span>🖼️ 高质量图片接口（可选 · OpenAI 中转站）</span>
          <span className="text-xs text-gray-500">{showAdvanced ? '▲' : '▼'}</span>
        </button>

        {showAdvanced && (
          <div className="mb-4 space-y-2 rounded-lg border border-gray-800 bg-gray-900/50 p-3">
            <p className="text-[11px] leading-relaxed text-gray-500">
              填入后，图片将改用此接口生成（画质远高于 Agnes flash）。留空则继续用 Agnes。
            </p>
            <div>
              <label className="mb-1 block text-[11px] text-gray-500">接口地址 Base URL</label>
              <input
                value={imgBase}
                onChange={(e) => setImgBase(e.target.value)}
                placeholder="https://你的中转站域名/v1"
                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-gray-500">API Key</label>
              <input
                type="password"
                value={imgKey}
                onChange={(e) => setImgKey(e.target.value)}
                placeholder="中转站的 API Key（sk-...）"
                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-gray-500">
                图片模型（填你中转站的实际模型名）
              </label>
              <input
                value={imgModel}
                onChange={(e) => setImgModel(e.target.value)}
                list="img-model-options"
                placeholder="例：flux-schnell（便宜又好）/ gpt-image-1"
                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
              />
              <datalist id="img-model-options">
                <option value="flux-schnell" />
                <option value="flux.1-schnell" />
                <option value="flux-dev" />
                <option value="flux-pro" />
                <option value="gpt-image-2" />
                <option value="gpt-image-1" />
                <option value="dall-e-3" />
              </datalist>
              <p className="mt-1 text-[11px] leading-relaxed text-gray-600">
                想便宜又好看：优先试 flux-schnell（约 gpt-image 的 1/10 价，质量远高于免费档）。
              </p>
            </div>
            <div className="border-t border-gray-800 pt-2">
              <label className="mb-1 block text-[11px] text-gray-500">
                提示词优化模型（强模型更懂原作，写出的提示词还原度高）
              </label>
              <input
                value={textModel}
                onChange={(e) => setTextModel(e.target.value)}
                list="text-model-options"
                placeholder="例：gpt-4o（留空则用 Agnes 弱模型）"
                className="mb-2 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
              />
              <datalist id="text-model-options">
                <option value="gpt-4o" />
                <option value="gpt-4.1" />
                <option value="claude-sonnet-4-6" />
                <option value="deepseek-chat" />
              </datalist>
              <input
                value={textBase}
                onChange={(e) => setTextBase(e.target.value)}
                placeholder="文本模型 Base URL（不同站才填，留空沿用上面图片的）"
                className="mb-2 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
              />
              <input
                type="password"
                value={textKey}
                onChange={(e) => setTextKey(e.target.value)}
                placeholder="文本模型 API Key（Key 不同才填，留空沿用上面图片的）"
                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
              />
              <p className="mt-1 text-[11px] leading-relaxed text-gray-600">
                图片模型和文本模型 Key 不一样时，就在这两栏单独填文本模型的地址/Key。
              </p>
            </div>
          </div>
        )}

        <button
          onClick={handleSave}
          disabled={!platformKey && !key.trim() && !(imgBase.trim() && imgKey.trim())}
          className="w-full rounded-lg bg-neon-cyan px-4 py-2 font-semibold text-black disabled:opacity-40"
        >
          保存
        </button>
      </div>
    </div>
  )
}
