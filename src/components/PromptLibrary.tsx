'use client'

export interface SavedPrompt {
  id: string
  title: string
  text: string
  createdAt: number
}

export default function PromptLibrary({
  items,
  onUse,
  onDelete,
}: {
  items: SavedPrompt[]
  onUse: (text: string) => void
  onDelete: (id: string) => void
}) {
  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-200">
        📚 我的提示词库
        <span className="rounded-full bg-gray-800 px-2 py-0.5 text-[11px] text-gray-400">
          {items.length}
        </span>
      </h3>

      {items.length === 0 ? (
        <p className="py-4 text-center text-xs text-gray-600">
          还没有收藏的提示词。生成满意的作品后点「⭐ 存入词库」即可积累你的灵感库。
        </p>
      ) : (
        <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
          {items.map((p) => (
            <li
              key={p.id}
              className="group rounded-lg border border-gray-800 bg-gray-900 p-2.5 transition hover:border-neon-cyan/40"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-neon-cyan">
                  {p.title}
                </span>
                <button
                  onClick={() => onDelete(p.id)}
                  className="text-gray-600 opacity-0 transition hover:text-red-400 group-hover:opacity-100"
                  title="删除"
                >
                  ✕
                </button>
              </div>
              <p className="mb-2 line-clamp-2 text-[11px] leading-relaxed text-gray-400">
                {p.text}
              </p>
              <button
                onClick={() => onUse(p.text)}
                className="rounded bg-gray-800 px-2 py-1 text-[11px] text-gray-300 transition hover:bg-neon-cyan hover:text-black"
              >
                ↩ 使用
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
