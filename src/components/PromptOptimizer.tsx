'use client'

export default function PromptOptimizer({
  generatedPrompt,
  value,
  onChange,
  onOptimize,
}: {
  generatedPrompt: string
  value: string
  onChange: (value: string) => void
  onOptimize: () => void
}) {
  const isEditing = !!value.trim()

  return (
    <section className="mt-4 border-t border-gray-800 pt-4" aria-labelledby="prompt-optimizer-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="prompt-optimizer-heading" className="text-sm font-semibold text-white">提示词优化</h2>
          <p className="mt-1 text-xs text-gray-500">免费本地整理画面、构图、参考图职责和质量约束，不调用图片 Provider，也不会消耗额度。</p>
        </div>
        <button
          type="button"
          onClick={onOptimize}
          disabled={!generatedPrompt.trim()}
          className="rounded border border-neon-cyan/60 px-3 py-1.5 text-xs font-medium text-neon-cyan hover:bg-neon-cyan hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
        >
          生成可编辑提示词
        </button>
      </div>

      {isEditing ? (
        <>
          <label className="mt-3 block">
            <span className="mb-1 block text-xs text-gray-500">最终图片提示词（将直接发送给图片模型）</span>
            <textarea
              value={value}
              onChange={(event) => onChange(event.target.value)}
              rows={9}
              className="w-full rounded border border-gray-700 bg-gray-950 px-3 py-2 font-mono text-xs leading-relaxed text-gray-200 focus:border-neon-cyan focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() => onChange('')}
            className="mt-2 text-xs text-gray-500 underline decoration-gray-700 underline-offset-2 hover:text-gray-300"
          >
            恢复为系统自动优化
          </button>
        </>
      ) : (
        <p className="mt-3 rounded border border-gray-800 bg-gray-950 px-3 py-2 text-xs leading-relaxed text-gray-500">
          当前会在生成前自动使用系统优化提示词；点击上方按钮可查看、修改并固定本次发送版本。
        </p>
      )}
    </section>
  )
}
