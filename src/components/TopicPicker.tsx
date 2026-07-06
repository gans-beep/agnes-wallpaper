'use client'

import { useState } from 'react'
import { TOPICS, type Topic } from '@/lib/topics'
import { useLocalStorage } from '@/lib/useLocalStorage'

/**
 * 热门选题面板：点主题 → 把「种子 + 随机变体」填进描述框；
 * 重复点同一主题 = 换一个变体（骰子效果）。
 * 支持用户自建选题（存本地，与内置合并），打造私人选题库。
 */
export default function TopicPicker({
  onPick,
}: {
  onPick: (text: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [manage, setManage] = useState(false)
  const [lastId, setLastId] = useState('')
  const [custom, setCustom] = useLocalStorage<Topic[]>('agnes_custom_topics', [])

  // 新建表单
  const [name, setName] = useState('')
  const [seed, setSeed] = useState('')
  const [variants, setVariants] = useState('')

  const all = [...TOPICS, ...custom]

  const pick = (t: Topic) => {
    const v =
      t.variants.length > 0
        ? t.variants[Math.floor(Math.random() * t.variants.length)]
        : ''
    onPick(v ? `${t.seed}，${v}` : t.seed)
    setLastId(t.id)
  }

  const addTopic = () => {
    if (!name.trim() || !seed.trim()) return
    const vs = variants
      .split(/[，,、\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
    setCustom((prev) => [
      ...prev,
      { id: `custom-${Date.now()}`, emoji: '⭐', name: name.trim(), seed: seed.trim(), variants: vs },
    ])
    setName('')
    setSeed('')
    setVariants('')
  }

  const removeTopic = (id: string) =>
    setCustom((prev) => prev.filter((t) => t.id !== id))

  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center justify-between">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1 text-xs text-gray-400 hover:text-neon-cyan"
        >
          <span>🔥 热门选题（点击填入 · 再点换变体 🎲）</span>
          <span className="text-gray-600">{open ? '▲' : '▼'}</span>
        </button>
        {open && (
          <button
            onClick={() => setManage((v) => !v)}
            className={`text-[11px] ${manage ? 'text-neon-cyan' : 'text-gray-600 hover:text-gray-300'}`}
          >
            {manage ? '完成' : '✏️ 管理'}
          </button>
        )}
      </div>

      {open && (
        <div className="rounded-lg border border-gray-800 bg-gray-900/40 p-2">
          <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
            {all.map((t) => {
              const isCustom = t.id.startsWith('custom-')
              return (
                <span key={t.id} className="relative">
                  <button
                    onClick={() => pick(t)}
                    title={t.seed}
                    className={`rounded-md border px-2 py-1 text-[11px] transition ${
                      lastId === t.id
                        ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
                        : 'border-gray-700 text-gray-300 hover:border-neon-cyan hover:text-neon-cyan'
                    } ${manage && isCustom ? 'pr-5' : ''}`}
                  >
                    {t.emoji} {t.name}
                  </button>
                  {manage && isCustom && (
                    <button
                      onClick={() => removeTopic(t.id)}
                      title="删除"
                      className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] text-white"
                    >
                      ✕
                    </button>
                  )}
                </span>
              )
            })}
          </div>

          {manage && (
            <div className="mt-2 space-y-1.5 border-t border-gray-800 pt-2">
              <p className="text-[11px] text-gray-500">新建自己的选题</p>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="主题名，如：故宫红墙"
                className="w-full rounded border border-gray-700 bg-gray-900 px-2 py-1 text-[11px] text-white focus:border-neon-cyan focus:outline-none"
              />
              <textarea
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                placeholder="中文种子提示词（会喂给 AI 扩写）"
                rows={2}
                className="w-full rounded border border-gray-700 bg-gray-900 px-2 py-1 text-[11px] text-white focus:border-neon-cyan focus:outline-none"
              />
              <input
                value={variants}
                onChange={(e) => setVariants(e.target.value)}
                placeholder="变体词，逗号分隔，如：雪景，夜景，黄昏"
                className="w-full rounded border border-gray-700 bg-gray-900 px-2 py-1 text-[11px] text-white focus:border-neon-cyan focus:outline-none"
              />
              <button
                onClick={addTopic}
                disabled={!name.trim() || !seed.trim()}
                className="w-full rounded bg-neon-cyan/90 px-2 py-1 text-[11px] font-semibold text-black disabled:opacity-40"
              >
                ＋ 添加到选题库
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
