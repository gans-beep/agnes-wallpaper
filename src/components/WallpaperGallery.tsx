'use client'

export interface WallpaperItem {
  id: string
  prompt: string
  imageUrl?: string
  videoUrl?: string
  status: 'image' | 'video' | 'video-loading' | 'error'
}

export default function WallpaperGallery({
  items,
  onLive,
  onVideo,
  onDelete,
  onReuse,
}: {
  items: WallpaperItem[]
  onLive: (item: WallpaperItem) => void
  onVideo: (item: WallpaperItem) => void
  onDelete: (id: string) => void
  onReuse: (prompt: string) => void
}) {
  if (items.length === 0) return null

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.id}
          className="group relative overflow-hidden rounded-xl border border-gray-800 bg-gray-900"
        >
          {item.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.imageUrl}
              alt={item.prompt}
              className="aspect-[9/16] w-full object-cover"
            />
          )}

          {item.status === 'video-loading' && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50">
              <span className="animate-pulse text-neon-cyan">生成视频中…</span>
            </div>
          )}

          {item.videoUrl && (
            <video
              src={item.videoUrl}
              loop
              autoPlay
              muted
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          {/* 删除按钮（常显，右上角） */}
          <button
            onClick={() => onDelete(item.id)}
            title="删除这张"
            className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-xs text-gray-300 opacity-0 transition hover:bg-red-600 hover:text-white group-hover:opacity-100"
          >
            ✕
          </button>

          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2 opacity-0 transition group-hover:opacity-100">
            <p className="mb-1 line-clamp-2 text-xs text-gray-300">{item.prompt}</p>

            <div className="flex gap-1">
              <button
                onClick={() => navigator.clipboard?.writeText(item.prompt)}
                title="复制提示词"
                className="flex-1 rounded bg-gray-700/80 px-2 py-1 text-xs text-gray-200 hover:bg-gray-600"
              >
                📋 提示词
              </button>
              <button
                onClick={() => onReuse(item.prompt)}
                title="用这段提示词重新生成"
                className="flex-1 rounded bg-gray-700/80 px-2 py-1 text-xs text-gray-200 hover:bg-gray-600"
              >
                ↩ 复用
              </button>
            </div>

            {item.imageUrl && (
              <button
                onClick={() => onLive(item)}
                className="mt-1 w-full rounded bg-neon-purple/80 px-2 py-1 text-xs text-white hover:bg-neon-purple"
              >
                ✨ 动效/GIF（免费）
              </button>
            )}
            {item.imageUrl && !item.videoUrl && item.status !== 'video-loading' && (
              <button
                onClick={() => onVideo(item)}
                title="用 Agnes 视频模型把这张图变成真 AI 视频（消耗额度）"
                className="mt-1 w-full rounded bg-gray-700/80 px-2 py-1 text-xs text-gray-200 hover:bg-gray-600"
              >
                🎬 AI 视频
              </button>
            )}
            {item.imageUrl && (
              <a
                href={item.imageUrl}
                download={`agnes-wallpaper-${item.id}.png`}
                className="mt-1 block w-full rounded bg-neon-cyan/80 px-2 py-1 text-center text-xs text-black hover:bg-neon-cyan"
              >
                ⬇ 下载图片
              </a>
            )}
            {item.videoUrl && (
              <a
                href={item.videoUrl}
                download={`agnes-wallpaper-${item.id}.mp4`}
                className="mt-1 block w-full rounded bg-neon-cyan/80 px-2 py-1 text-center text-xs text-black hover:bg-neon-cyan"
              >
                ⬇ 下载视频
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
