'use client'

import type { ProviderId } from '@/lib/providers/types'
import type { StudioProviderSettings } from '@/lib/providerSettings'

const imageModels: Record<string, Array<{ value: string; label: string }>> = {
  wan: [{ value: 'wan2.6-image', label: 'Wan 2.6 Image · 参考图一致性' }],
  volcengine: [
    { value: 'doubao-seedream-5-0-lite', label: 'Seedream 5.0 Lite · ¥0.22/张' },
    { value: 'doubao-seedream-5-0-pro', label: 'Seedream 5.0 Pro · ¥0.30/张起' },
  ],
  openai: [{ value: 'gpt-image-1', label: 'OpenAI-compatible · 自定义模型' }],
  agnes: [{ value: 'agnes-image-2.1-flash', label: 'Agnes Flash · 兼容兜底' }],
}

const videoModels: Record<string, Array<{ value: string; label: string }>> = {
  bigmodel: [{ value: 'cogvideox-3', label: 'CogVideoX-3 · 约 ¥1/次' }],
  volcengine: [
    { value: 'doubao-seedance-1-5-pro', label: 'Seedance 1.5 Pro · 720P 无声约 ¥0.86' },
    { value: 'doubao-seedance-2-0', label: 'Seedance 2.0 · 720P 约 ¥4.97' },
  ],
  wan: [
    { value: 'wan2.6-i2v-flash', label: 'Wan 2.6 I2V Flash · 720P/5s 无声约 ¥0.75' },
    { value: 'wan2.7-i2v', label: 'Wan 2.7 I2V · 720P/5s 有声约 ¥3' },
  ],
  agnes: [{ value: 'agnes-video-v2.0', label: 'Agnes Video · 兼容兜底' }],
}

function endpointLabel(value: string, fallback: string): string {
  if (!value.trim()) return fallback
  try {
    return new URL(value).host
  } catch {
    return '地址格式待校验'
  }
}

function ProviderField({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-gray-500">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-gray-200 focus:border-neon-cyan focus:outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  )
}

export default function ProviderSettings({
  value,
  onChange,
}: {
  value: StudioProviderSettings
  onChange: (value: StudioProviderSettings) => void
}) {
  const patch = (next: Partial<StudioProviderSettings>) => onChange({ ...value, ...next })
  const currentImageModels = imageModels[value.imageProvider] || imageModels.openai
  const selectableImageModels = currentImageModels.some((model) => model.value === value.imageModel)
    ? currentImageModels
    : [{ value: value.imageModel, label: `${value.imageModel} · 已迁移` }, ...currentImageModels]

  const setImageProvider = (provider: string) => {
    const nextProvider = provider as ProviderId
    patch({
      imageProvider: nextProvider,
      imageModel: imageModels[provider][0].value,
    })
  }
  const setVideoProvider = (provider: string) => {
    const nextProvider = provider as ProviderId
    patch({
      videoProvider: nextProvider,
      videoModel: videoModels[provider][0].value,
    })
  }

  return (
    <details className="rounded-lg border border-gray-800 bg-gray-950">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-gray-200">
        Provider 与 API Key
        <span className="ml-2 text-xs font-normal text-gray-600">仅保存在当前浏览器</span>
      </summary>
      <div className="grid gap-5 border-t border-gray-800 p-4 lg:grid-cols-2">
        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold uppercase tracking-wider text-neon-cyan">候选图片</legend>
          <ProviderField
            label="平台"
            value={value.imageProvider}
            options={[
              { value: 'wan', label: '阿里云百炼 / Wan' },
              { value: 'volcengine', label: '火山方舟 / Seedream' },
              { value: 'openai', label: 'OpenAI-compatible' },
              { value: 'agnes', label: 'Agnes' },
            ]}
            onChange={setImageProvider}
          />
          {value.imageProvider === 'openai' ? (
            <label className="block">
              <span className="mb-1 block text-xs text-gray-500">图片模型</span>
              <input
                value={value.imageModel}
                onChange={(event) => patch({ imageModel: event.target.value })}
                placeholder="gpt-image-1 / flux-schnell"
                className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-gray-200 focus:border-neon-cyan focus:outline-none"
              />
            </label>
          ) : (
            <ProviderField
              label="模型"
              value={value.imageModel}
              options={selectableImageModels}
              onChange={(imageModel) => patch({ imageModel })}
            />
          )}
          <label className="block">
            <span className="mb-1 block text-xs text-gray-500">图片 API Key</span>
            <input
              type="password"
              value={value.imageApiKey}
              onChange={(event) => patch({ imageApiKey: event.target.value })}
              className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white focus:border-neon-cyan focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-gray-500">自定义创建地址（可选）</span>
            <input
              type="url"
              value={value.imageBaseURL}
              onChange={(event) => patch({ imageBaseURL: event.target.value })}
              placeholder="留空使用官方地址"
              className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-xs text-gray-300 focus:border-neon-cyan focus:outline-none"
            />
          </label>
          <p aria-live="polite" className="text-[11px] leading-relaxed text-gray-500">
            当前候选图将请求 {endpointLabel(value.imageBaseURL, 'Provider 官方地址')} 的 {value.imageModel}；输入后会保存到当前浏览器。
          </p>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold uppercase tracking-wider text-amber-300">成片视频</legend>
          <ProviderField
            label="平台"
            value={value.videoProvider}
            options={[
              { value: 'bigmodel', label: '智谱 / CogVideoX' },
              { value: 'volcengine', label: '火山方舟 / Seedance' },
              { value: 'wan', label: '阿里云百炼 / Wan' },
              { value: 'agnes', label: 'Agnes' },
            ]}
            onChange={setVideoProvider}
          />
          <ProviderField
            label="模型"
            value={value.videoModel}
            options={videoModels[value.videoProvider] || videoModels.bigmodel}
            onChange={(videoModel) => patch({ videoModel })}
          />
          <label className="block">
            <span className="mb-1 block text-xs text-gray-500">视频 API Key</span>
            <input
              type="password"
              value={value.videoApiKey}
              onChange={(event) => patch({ videoApiKey: event.target.value })}
              className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white focus:border-amber-300 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-gray-500">自定义创建地址（可选）</span>
            <input
              type="url"
              value={value.videoBaseURL}
              onChange={(event) => patch({ videoBaseURL: event.target.value })}
              placeholder="留空使用官方地址"
              className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-xs text-gray-300 focus:border-amber-300 focus:outline-none"
            />
          </label>
          {value.videoBaseURL && (
            <label className="block">
              <span className="mb-1 block text-xs text-gray-500">自定义状态查询地址</span>
              <input
                type="url"
                value={value.videoStatusBaseURL}
                onChange={(event) => patch({ videoStatusBaseURL: event.target.value })}
                placeholder="留空使用该 Provider 官方状态地址"
                className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-xs text-gray-300 focus:border-amber-300 focus:outline-none"
              />
            </label>
          )}
        </fieldset>
      </div>
    </details>
  )
}
