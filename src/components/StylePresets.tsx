'use client'

const PRESETS = [
  { label: '🎌 动漫风', value: 'anime style, vibrant colors, cel shading' },
  { label: '🌃 赛博朋克', value: 'cyberpunk, neon lights, futuristic, dark atmosphere' },
  { label: '⚔️ 忍者风', value: 'ninja warrior, dynamic pose, Japanese aesthetic' },
  { label: '🌌 星空科幻', value: 'space sci-fi, stars, nebula, cosmic' },
  { label: '🌸 日系唯美', value: 'Japanese aesthetic, soft pastel, cherry blossom' },
  { label: '🔥 热血战斗', value: 'action battle scene, energy aura, dramatic lighting' },
  { label: '🎬 写实增强', value: 'semi-realistic anime-CG hybrid, painterly realism, detailed realistic lighting and textures, sharp detailed background' },
]

export default function StylePresets({
  onSelect,
  active,
}: {
  onSelect: (style: string) => void
  active?: string
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {PRESETS.map((p) => (
        <button
          key={p.label}
          onClick={() => onSelect(p.value)}
          className={`rounded-lg border px-3 py-1.5 text-sm transition ${(active === p.value)
            ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
            : 'border-gray-700 text-gray-400 hover:border-gray-500'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}