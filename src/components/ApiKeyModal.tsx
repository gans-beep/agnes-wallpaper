'use client'

import { useState, useEffect } from 'react'
import type { ImageProvider } from '@/lib/agnes'

const STORAGE_KEY = 'agnes_api_key'
const PROVIDER_KEY = 'agnes_image_provider'

export default function ApiKeyModal({
  open,
  onSaved,
  onProvider,
  onClose,
}: {
  open: boolean
  onSaved: (key: string) => void
  onProvider: (p: ImageProvider | null) => void
  onClose: () => void
}) {
  const [key, setKey] = useState('')
  const [providerKind, setProviderKind] =
    useState<ImageProvider['kind']>('openai')
  // 高质量图片接口（OpenAI 兼容中转站，可选）
  const [imgBase, setImgBase] = useState('')
  const [imgKey, setImgKey] = useState('')
  const [imgModel, setImgModel] = useState('gpt-image-1')
  const [sdSampler, setSdSampler] = useState('DPM++ 2M Karras')
  const [sdSteps, setSdSteps] = useState(22)
  const [sdCfgScale, setSdCfgScale] = useState(6.5)
  const [sdCheckpoint, setSdCheckpoint] = useState('')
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
        setProviderKind(p.kind || 'openai')
        setImgBase(p.baseURL || '')
        setImgKey(p.apiKey || '')
        setImgModel(p.model || 'gpt-image-1')
        setSdSampler(p.sdSampler || 'DPM++ 2M Karras')
        setSdSteps(p.sdSteps || 22)
        setSdCfgScale(p.sdCfgScale || 6.5)
        setSdCheckpoint(p.sdCheckpoint || '')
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
    if (providerKind === 'sd-webui' && imgBase.trim()) {
      const hasTextProvider = !!(textBase.trim() && textKey.trim() && textModel.trim())
      provider = {
        kind: 'sd-webui',
        baseURL: imgBase.trim().replace(/\/+$/, ''),
        apiKey: 'local',
        model: imgModel.trim() || 'local-sd-webui',
        sdSampler: sdSampler.trim() || 'DPM++ 2M Karras',
        sdSteps: Number(sdSteps) || 22,
        sdCfgScale: Number(sdCfgScale) || 6.5,
        sdCheckpoint: sdCheckpoint.trim() || undefined,
        textModel: hasTextProvider ? textModel.trim() : undefined,
        textBaseURL: hasTextProvider ? textBase.trim().replace(/\/+$/, '') : undefined,
        textApiKey: hasTextProvider ? textKey.trim() : undefined,
      }
      localStorage.setItem(PROVIDER_KEY, JSON.stringify(provider))
    } else if (imgBase.trim() && imgKey.trim()) {
      provider = {
        kind: 'openai',
        baseURL: imgBase.trim().replace(/\/+$/, ''),
        apiKey: imgKey.trim(),
        model: imgModel.trim() || 'gpt-image-1',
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
        <p className="mb-3 text-sm text-gray-400">
          在{' '}
          <a
            href="https://platform.agnes-ai.com"
            target="_blank"
            className="text-neon-cyan underline"
          >
            platform.agnes-ai.com
          </a>{' '}
          免费获取 Agnes Key（用于提示词优化，不用绑卡）。
        </p>
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Agnes API Key"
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
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/30 p-1">
              <button
                onClick={() => {
                  setProviderKind('openai')
                  if (!imgBase || imgBase.startsWith('http://127.0.0.1')) setImgBase('')
                  if (imgKey === 'local') setImgKey('')
                  if (!imgModel || imgModel === 'local-sd-webui') setImgModel('gpt-image-1')
                }}
                className={`rounded-md px-2 py-1.5 text-xs transition ${
                  providerKind === 'openai'
                    ? 'bg-neon-cyan/15 text-neon-cyan'
                    : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                云端中转站
              </button>
              <button
                onClick={() => {
                  setProviderKind('sd-webui')
                  if (!imgBase || !imgBase.startsWith('http://127.0.0.1')) {
                    setImgBase('http://127.0.0.1:7860')
                  }
                  if (!imgModel || imgModel.startsWith('gpt-image')) {
                    setImgModel('local-sd-webui')
                  }
                }}
                className={`rounded-md px-2 py-1.5 text-xs transition ${
                  providerKind === 'sd-webui'
                    ? 'bg-green-500/15 text-green-300'
                    : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                本地显卡
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-gray-500">
              {providerKind === 'sd-webui'
                ? '本地模式调用 Forge / A1111 的 --api 接口，图片由你的 GTX 1060 生成，单张成本接近电费。'
                : '填入后，图片将改用此接口生成（画质远高于 Agnes flash）。留空则继续用 Agnes。提示词优化仍走上面的 Agnes Key。'}
            </p>
            <div>
              <label className="mb-1 block text-[11px] text-gray-500">
                {providerKind === 'sd-webui' ? '本地 WebUI 地址' : '接口地址 Base URL'}
              </label>
              <input
                value={imgBase}
                onChange={(e) => setImgBase(e.target.value)}
                placeholder={
                  providerKind === 'sd-webui'
                    ? 'http://127.0.0.1:7860'
                    : 'https://你的中转站域名/v1'
                }
                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
              />
            </div>
            {providerKind === 'openai' && (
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
            )}
            <div>
              <label className="mb-1 block text-[11px] text-gray-500">
                {providerKind === 'sd-webui'
                  ? '本地模型标记 / checkpoint 名'
                  : '图片模型（填你中转站的实际模型名）'}
              </label>
              <input
                value={imgModel}
                onChange={(e) => setImgModel(e.target.value)}
                list={providerKind === 'openai' ? 'img-model-options' : undefined}
                placeholder={
                  providerKind === 'sd-webui'
                    ? 'local-sd-webui，或填 checkpoint 文件名'
                    : '例：flux-schnell（便宜又好）/ gpt-image-2'
                }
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
              {providerKind === 'openai' ? (
                <p className="mt-1 text-[11px] leading-relaxed text-gray-600">
                  想便宜又好看：优先试 flux-schnell（约 gpt-image 的 1/10 价，质量远高于免费档）。
                </p>
              ) : (
                <p className="mt-1 text-[11px] leading-relaxed text-gray-600">
                  GTX 1060 建议优先跑 SD1.5 动漫模型；如果不想切模型，这里可保留 local-sd-webui。
                </p>
              )}
            </div>
            {providerKind === 'sd-webui' && (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-gray-500">采样器</label>
                  <input
                    value={sdSampler}
                    onChange={(e) => setSdSampler(e.target.value)}
                    className="w-full rounded-lg border border-gray-700 bg-gray-900 px-2 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-gray-500">步数</label>
                  <input
                    type="number"
                    min={8}
                    max={40}
                    value={sdSteps}
                    onChange={(e) => setSdSteps(Number(e.target.value))}
                    className="w-full rounded-lg border border-gray-700 bg-gray-900 px-2 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-gray-500">CFG</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    step={0.5}
                    value={sdCfgScale}
                    onChange={(e) => setSdCfgScale(Number(e.target.value))}
                    className="w-full rounded-lg border border-gray-700 bg-gray-900 px-2 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
                  />
                </div>
                <div className="col-span-3">
                  <label className="mb-1 block text-[11px] text-gray-500">
                    可选：checkpoint 完整名
                  </label>
                  <input
                    value={sdCheckpoint}
                    onChange={(e) => setSdCheckpoint(e.target.value)}
                    placeholder="例：meinamix_v11.safetensors（留空则用 WebUI 当前模型）"
                    className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
                  />
                </div>
              </div>
            )}
            <div className="border-t border-gray-800 pt-2">
              <label className="mb-1 block text-[11px] text-gray-500">
                提示词优化模型（强模型更懂原作，写出的提示词还原度高）
              </label>
              <input
                value={textModel}
                onChange={(e) => setTextModel(e.target.value)}
                list="text-model-options"
                placeholder="例：gpt-5.5 / gpt-4o（留空则用 Agnes 弱模型）"
                className="mb-2 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs text-white focus:border-neon-cyan focus:outline-none"
              />
              <datalist id="text-model-options">
                <option value="gpt-5.5" />
                <option value="gpt-5" />
                <option value="gpt-4.1" />
                <option value="gpt-4o" />
                <option value="claude-3-5-sonnet" />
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
          disabled={
            !key.trim() &&
            !(
              providerKind === 'sd-webui'
                ? imgBase.trim()
                : imgBase.trim() && imgKey.trim()
            )
          }
          className="w-full rounded-lg bg-neon-cyan px-4 py-2 font-semibold text-black disabled:opacity-40"
        >
          保存
        </button>
      </div>
    </div>
  )
}
