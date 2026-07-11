'use client'

import type { ProductionItem } from '@/lib/galleryStore'

function statusLabel(item: ProductionItem): string {
  if (item.status === 'VIDEO_PENDING') return '视频生成中'
  if (item.status === 'VIDEO_SUCCEEDED') return '视频已完成'
  if (item.status === 'FAILED') return '生成失败'
  return '首帧已就绪'
}

export default function ProductionGallery({
  items,
  onDelete,
}: {
  items: ProductionItem[]
  onDelete: (id: string) => void
}) {
  if (!items.length) return null

  return (
    <section className="border-t border-gray-900 pt-6" aria-labelledby="production-heading">
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <h2 id="production-heading" className="text-sm font-semibold text-white">作品与任务</h2>
          <p className="mt-1 text-xs text-gray-500">保存在当前浏览器 IndexedDB。</p>
        </div>
        <span className="text-xs text-gray-600">{items.length} 条</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => (
          <article key={item.id} className="overflow-hidden rounded-lg border border-gray-800 bg-gray-950">
            <div className="relative aspect-[9/16] bg-black">
              {item.videoUrl ? (
                <video
                  src={item.videoUrl}
                  controls
                  loop
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.imageUrl} alt="作品首帧" className="h-full w-full object-cover" />
              )}
              {item.status === 'VIDEO_PENDING' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60" aria-live="polite">
                  <span className="animate-pulse text-sm text-amber-200">视频生成中…</span>
                </div>
              )}
            </div>

            <div className="p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className={item.status === 'FAILED' ? 'text-red-300' : 'text-gray-300'}>
                  {statusLabel(item)}
                </span>
                <span className="text-gray-600">
                  {item.actualCostCny != null
                    ? `¥${item.actualCostCny.toFixed(2)}`
                    : item.estimatedCost?.amountCny != null
                      ? `约 ¥${item.estimatedCost.amountCny.toFixed(2)}`
                      : ''}
                </span>
              </div>
              <p className="mt-2 truncate text-[11px] text-gray-600" title={item.model}>
                {item.provider || 'legacy'} · {item.model || '未知模型'}
              </p>
              {item.error && <p className="mt-2 text-xs text-red-300">{item.error}</p>}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(item.prompt)}
                  className="flex-1 rounded bg-gray-800 px-2 py-1.5 text-xs text-gray-200 hover:bg-gray-700"
                >
                  复制提示词
                </button>
                <a
                  href={item.videoUrl || item.imageUrl}
                  download={`content-studio-${item.id}.${item.videoUrl ? 'mp4' : 'png'}`}
                  className="flex-1 rounded bg-neon-cyan px-2 py-1.5 text-center text-xs font-medium text-black hover:bg-cyan-300"
                >
                  下载
                </a>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  aria-label="删除本地作品记录"
                  className="rounded bg-gray-900 px-2 py-1.5 text-xs text-red-300 hover:bg-red-950"
                >
                  删除
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
