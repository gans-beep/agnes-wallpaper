'use client'

import { useState } from 'react'
import {
  MODIFIER_GROUPS,
  NEGATIVE_PRESETS,
  TECHNIQUE_CARDS,
} from '@/lib/promptTechniques'

type Tab = 'modifiers' | 'negative' | 'skills'

export default function TechniquePanel({
  onInsertModifier,
  onAddNegative,
  onApplyExample,
}: {
  onInsertModifier: (value: string) => void
  onAddNegative: (value: string) => void
  onApplyExample: (text: string) => void
}) {
  const [tab, setTab] = useState<Tab>('modifiers')

  const tabs: { key: Tab; label: string }[] = [
    { key: 'modifiers', label: '🏷️ 修饰词' },
    { key: 'negative', label: '🚫 负面' },
    { key: 'skills', label: '💡 技巧' },
  ]

  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-4">
      <div className="mb-3 flex gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-2.5 py-1 text-xs transition ${
              tab === t.key
                ? 'bg-neon-cyan/15 text-neon-cyan'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'modifiers' && (
        <div className="flex max-h-72 flex-col gap-3 overflow-y-auto pr-1">
          <p className="text-[11px] text-gray-600">点击标签追加到提示词末尾</p>
          {MODIFIER_GROUPS.map((g) => (
            <div key={g.category}>
              <p className="mb-1.5 text-[11px] font-medium text-gray-400">
                {g.icon} {g.category}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {g.modifiers.map((m) => (
                  <button
                    key={m.value}
                    onClick={() => onInsertModifier(m.value)}
                    title={m.value}
                    className="rounded-md border border-gray-700 px-2 py-1 text-[11px] text-gray-300 transition hover:border-neon-cyan hover:text-neon-cyan"
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'negative' && (
        <div className="flex flex-col gap-2">
          <p className="text-[11px] text-gray-600">点击填入「负面提示词」框</p>
          {NEGATIVE_PRESETS.map((n) => (
            <button
              key={n.label}
              onClick={() => onAddNegative(n.value)}
              className="rounded-lg border border-gray-800 bg-gray-900 p-2 text-left transition hover:border-neon-purple/50"
            >
              <span className="text-xs font-medium text-neon-purple">{n.label}</span>
              <span className="mt-0.5 block line-clamp-1 text-[11px] text-gray-500">
                {n.value}
              </span>
            </button>
          ))}
        </div>
      )}

      {tab === 'skills' && (
        <div className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
          {TECHNIQUE_CARDS.map((c) => (
            <div
              key={c.title}
              className="rounded-lg border border-gray-800 bg-gray-900 p-3"
            >
              <p className="mb-1 text-xs font-semibold text-gray-200">
                {c.icon} {c.title}
              </p>
              <p className="mb-2 text-[11px] leading-relaxed text-gray-400">{c.desc}</p>
              {c.example && (
                <div className="rounded bg-black/40 p-2">
                  <p className="mb-1.5 line-clamp-2 text-[11px] italic text-gray-500">
                    {c.example}
                  </p>
                  <button
                    onClick={() => onApplyExample(c.example!)}
                    className="rounded bg-gray-800 px-2 py-0.5 text-[11px] text-gray-300 transition hover:bg-neon-cyan hover:text-black"
                  >
                    应用示例
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
