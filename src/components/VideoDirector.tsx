'use client'

import { useMemo, useState } from 'react'
import type { StudioProviderSettings } from '@/lib/providerSettings'
import { buildVideoPrompt, DIRECTOR_PRESETS } from '@/lib/prompts/buildVideoPrompt'
import { estimateVideoCost, getVideoCapabilityIssues } from '@/lib/providers/catalog'
import type {
  DirectorPresetId,
} from '@/lib/prompts/types'
import type {
  ImageCandidate,
  ReferenceKind,
  VideoGenerationRequest,
  VideoResolution,
} from '@/lib/providers/types'

const BUDGET_LIMIT_CNY = 5

export default function VideoDirector({
  candidate,
  settings,
  referenceKind,
  isSubmitting,
  onSubmit,
}: {
  candidate: ImageCandidate
  settings: StudioProviderSettings
  referenceKind: ReferenceKind
  isSubmitting: boolean
  onSubmit: (request: VideoGenerationRequest) => void
}) {
  const [presetId, setPresetId] = useState<DirectorPresetId>('stable-motion')
  const [subjectMotion, setSubjectMotion] = useState(DIRECTOR_PRESETS['stable-motion'].subjectMotion)
  const [cameraMotion, setCameraMotion] = useState(DIRECTOR_PRESETS['stable-motion'].cameraMotion)
  const [environmentMotion, setEnvironmentMotion] = useState(DIRECTOR_PRESETS['stable-motion'].environmentMotion)
  const [rhythm, setRhythm] = useState(DIRECTOR_PRESETS['stable-motion'].rhythm)
  const [negative, setNegative] = useState('不要张嘴说话')
  const [resolution, setResolution] = useState<VideoResolution>('720p')
  const [hasAudio, setHasAudio] = useState(false)
  const [budgetConfirmed, setBudgetConfirmed] = useState(false)

  const selectPreset = (id: DirectorPresetId) => {
    const preset = DIRECTOR_PRESETS[id]
    setPresetId(id)
    setSubjectMotion(preset.subjectMotion)
    setCameraMotion(preset.cameraMotion)
    setEnvironmentMotion(preset.environmentMotion)
    setRhythm(preset.rhythm)
  }

  const request = useMemo<VideoGenerationRequest>(() => ({
    provider: settings.videoProvider,
    model: settings.videoModel,
    prompt: buildVideoPrompt({
      preset: presetId,
      subjectMotion,
      cameraMotion,
      environmentMotion,
      rhythm,
      negative,
    }),
    imageUrl: candidate.imageUrl || '',
    durationSeconds: 5,
    resolution,
    aspectRatio: '9:16',
    hasAudio,
    referenceKind,
  }), [
    settings.videoProvider,
    settings.videoModel,
    presetId,
    subjectMotion,
    cameraMotion,
    environmentMotion,
    rhythm,
    negative,
    candidate.imageUrl,
    resolution,
    hasAudio,
    referenceKind,
  ])

  const estimate = useMemo(() => estimateVideoCost(request), [request])
  const issues = useMemo(() => {
    const next = getVideoCapabilityIssues(request)
    if (/^data:image\//.test(request.imageUrl) && request.provider === 'wan') {
      next.push('Wan 需要 HTTPS 首帧；当前候选是本地 data URL，请改用 CogVideoX')
    }
    if (/^data:image\//.test(request.imageUrl) && request.provider === 'volcengine') {
      next.push('Seedance 需要 HTTPS 首帧；当前候选是本地 data URL，请改用 CogVideoX')
    }
    return next
  }, [request])
  const isOverBudget = (estimate.amountCny || 0) > BUDGET_LIMIT_CNY
  const canSubmit =
    !!candidate.imageUrl &&
    !!settings.videoApiKey.trim() &&
    !issues.length &&
    (!isOverBudget || budgetConfirmed) &&
    !isSubmitting

  return (
    <section className="mt-5 rounded-lg border border-amber-300/30 bg-gray-900/50 p-4" aria-labelledby="director-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="director-heading" className="text-sm font-semibold text-white">3. 视频导演</h2>
          <p className="mt-1 text-xs text-gray-500">少动人物，多动镜头与环境，优先保持脸和服装稳定。</p>
        </div>
        <div className="text-right text-xs">
          <p className="text-gray-500">{settings.videoModel}</p>
          <p className="mt-1 font-medium text-amber-200">
            {estimate.amountCny == null ? '价格未知' : `预计 ¥${estimate.amountCny.toFixed(2)}`}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {Object.values(DIRECTOR_PRESETS).map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => selectPreset(preset.id)}
            aria-pressed={presetId === preset.id}
            className={`rounded border p-3 text-left transition ${
              presetId === preset.id
                ? 'border-amber-300 bg-amber-300/10'
                : 'border-gray-700 bg-gray-950 hover:border-gray-500'
            }`}
          >
            <span className="block text-xs font-medium text-gray-100">{preset.label}</span>
            <span className="mt-1 block text-[11px] leading-relaxed text-gray-500">{preset.description}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {[
          ['主体动作', subjectMotion, setSubjectMotion],
          ['镜头运动', cameraMotion, setCameraMotion],
          ['环境动态', environmentMotion, setEnvironmentMotion],
          ['节奏', rhythm, setRhythm],
        ].map(([label, value, setter]) => (
          <label key={label as string} className="block">
            <span className="mb-1 block text-xs text-gray-500">{label as string}</span>
            <textarea
              value={value as string}
              onChange={(event) => (setter as (value: string) => void)(event.target.value)}
              rows={2}
              className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-xs text-gray-200 focus:border-amber-300 focus:outline-none"
            />
          </label>
        ))}
      </div>

      <label className="mt-3 block">
        <span className="mb-1 block text-xs text-gray-500">额外禁止项</span>
        <input
          value={negative}
          onChange={(event) => setNegative(event.target.value)}
          className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 text-xs text-gray-200 focus:border-amber-300 focus:outline-none"
        />
      </label>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-gray-300">
        <label className="flex items-center gap-2">
          分辨率
          <select
            value={resolution}
            onChange={(event) => setResolution(event.target.value as VideoResolution)}
            className="rounded border border-gray-700 bg-gray-950 px-2 py-1.5"
          >
            <option value="480p">480P 试片</option>
            <option value="720p">720P 发布</option>
            <option value="1080p">1080P 重点作品</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={hasAudio} onChange={(event) => setHasAudio(event.target.checked)} />
          模型生成声音
        </label>
      </div>

      {!!issues.length && (
        <ul role="alert" className="mt-4 space-y-1 rounded border border-red-400/30 bg-red-400/5 p-3 text-xs text-red-200">
          {issues.map((issue) => <li key={issue}>• {issue}</li>)}
        </ul>
      )}
      {isOverBudget && (
        <label className="mt-4 flex items-start gap-2 text-xs text-amber-200">
          <input type="checkbox" checked={budgetConfirmed} onChange={(event) => setBudgetConfirmed(event.target.checked)} />
          我确认本次预计超过 ¥{BUDGET_LIMIT_CNY}，仍要提交。
        </label>
      )}
      {!settings.videoApiKey.trim() && (
        <p className="mt-4 text-xs text-amber-200">请先在 Provider 设置中填写视频 API Key。</p>
      )}

      <button
        type="button"
        onClick={() => onSubmit(request)}
        disabled={!canSubmit}
        className="mt-4 w-full rounded bg-amber-300 px-4 py-3 text-sm font-semibold text-black hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {isSubmitting ? '视频任务处理中…' : '提交 5 秒视频任务'}
      </button>
    </section>
  )
}
