'use client'

import type { ImageCandidate } from '@/lib/providers/types'

export default function CandidateGrid({
  items,
  selectedId,
  onSelect,
}: {
  items: ImageCandidate[]
  selectedId: string | null
  onSelect: (item: ImageCandidate) => void
}) {
  if (!items.length) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-lg border border-dashed border-gray-800 bg-gray-950/40 px-6 text-center">
        <div>
          <p className="text-sm text-gray-400">候选区等待生成</p>
          <p className="mt-1 text-xs text-gray-600">先生成 4 张低成本首帧，再挑一张制作视频。</p>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="候选首帧">
      {items.map((item, index) => {
        const isSelected = item.id === selectedId
        return (
          <article
            key={item.id}
            className={`overflow-hidden rounded-lg border bg-gray-950 ${
              isSelected ? 'border-neon-cyan ring-1 ring-neon-cyan' : 'border-gray-800'
            }`}
          >
            <div className="relative aspect-[9/16] bg-gray-900">
              {item.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.imageUrl}
                  alt={`候选首帧 ${index + 1}`}
                  className="h-full w-full object-cover"
                />
              ) : item.status === 'FAILED' ? (
                <div className="flex h-full items-center justify-center p-3 text-center text-xs text-red-300">
                  {item.error || '生成失败'}
                </div>
              ) : (
                <div className="flex h-full items-center justify-center" aria-busy="true">
                  <span className="animate-pulse text-xs text-gray-500">生成中…</span>
                </div>
              )}
              <span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-1 text-[11px] text-white">
                {index + 1}
              </span>
            </div>

            <div className="p-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500">
                <span className="truncate">{item.model || '等待模型'}</span>
                <span>
                  {item.estimatedCost?.amountCny == null
                    ? '价格未知'
                    : `约 ¥${item.estimatedCost.amountCny.toFixed(2)}`}
                </span>
              </div>
              {item.status === 'SUCCEEDED' && item.imageUrl && (
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  aria-pressed={isSelected}
                  className={`mt-2 w-full rounded px-2 py-1.5 text-xs font-medium transition ${
                    isSelected
                      ? 'bg-neon-cyan text-black'
                      : 'bg-gray-800 text-gray-200 hover:bg-gray-700'
                  }`}
                >
                  {isSelected ? '已选为视频首帧' : '选择这张'}
                </button>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )
}
