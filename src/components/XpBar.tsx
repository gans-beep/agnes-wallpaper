'use client'

import { levelInfo, type XpStats } from '@/lib/experience'

export default function XpBar({ stats }: { stats: XpStats }) {
  const info = levelInfo(stats.xp)

  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-3">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-neon-cyan">
          <span className="text-base">{info.icon}</span>
          Lv.{info.level} {info.title}
        </span>
        <span className="text-xs text-gray-500">{stats.xp} XP</span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-gray-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-purple transition-all duration-500"
          style={{ width: `${info.progress * 100}%` }}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-gray-500">
        <span>
          {info.isMax
            ? '已达最高等级 🏆'
            : `距下一级还差 ${info.needXp - info.curXp} XP`}
        </span>
        <span className="flex gap-2">
          <span>🖼️ {stats.images}</span>
          <span>🎬 {stats.videos}</span>
          <span>📚 {stats.prompts}</span>
        </span>
      </div>
    </div>
  )
}
