'use client'

import type { ChangeEvent } from 'react'
import type { ReferenceImage, ReferenceKind, ReferenceRole } from '@/lib/providers/types'

const MAX_FILE_BYTES = 5 * 1024 * 1024

const slots: Array<{ role: ReferenceRole; label: string; hint: string }> = [
  { role: 'identity', label: '人物身份', hint: '脸型、发型、标志性特征' },
  { role: 'outfit', label: '服装与道具', hint: '衣服、配饰、武器和姿态' },
  { role: 'scene', label: '场景与构图', hint: '环境结构、机位和氛围' },
]

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export default function ReferenceInputs({
  images,
  onChange,
  onError,
}: {
  images: ReferenceImage[]
  onChange: (images: ReferenceImage[]) => void
  onError: (message: string) => void
}) {
  const handleFile = async (
    role: ReferenceRole,
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      onError('参考图仅支持 PNG、JPEG 或 WebP')
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      onError('单张参考图不能超过 5 MB')
      return
    }
    try {
      const dataUrl = await readAsDataUrl(file)
      const previous = images.find((image) => image.role === role)
      const next: ReferenceImage = {
        id: previous?.id || `${role}-${Date.now()}`,
        role,
        name: file.name,
        dataUrl,
        kind: previous?.kind || 'anime',
      }
      onChange([...images.filter((image) => image.role !== role), next])
    } catch {
      onError('读取参考图失败，请重试')
    }
  }

  const setKind = (role: ReferenceRole, kind: ReferenceKind) => {
    onChange(images.map((image) => (image.role === role ? { ...image, kind } : image)))
  }

  return (
    <section aria-labelledby="reference-heading">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 id="reference-heading" className="text-sm font-semibold text-white">
            1. 分配参考图职责
          </h2>
          <p className="mt-1 text-xs text-gray-500">模型会按职责读取，不把人物、衣服和背景混在一起。</p>
        </div>
        <span className="text-xs text-gray-500">{images.length}/3</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {slots.map((slot) => {
          const image = images.find((item) => item.role === slot.role)
          return (
            <div key={slot.role} className="overflow-hidden rounded-lg border border-gray-800 bg-gray-950">
              {image ? (
                <div className="relative aspect-[3/2] bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.dataUrl} alt={`${slot.label}参考图`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => onChange(images.filter((item) => item.role !== slot.role))}
                    className="absolute right-2 top-2 rounded bg-black/70 px-2 py-1 text-xs text-white hover:bg-red-600"
                    aria-label={`删除${slot.label}参考图`}
                  >
                    删除
                  </button>
                </div>
              ) : (
                <label className="flex aspect-[3/2] cursor-pointer flex-col items-center justify-center bg-gray-900 text-center hover:bg-gray-800">
                  <span className="text-2xl" aria-hidden="true">＋</span>
                  <span className="mt-1 text-xs text-gray-300">上传{slot.label}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => handleFile(slot.role, event)}
                  />
                </label>
              )}
              <div className="p-3">
                <p className="text-xs font-medium text-gray-200">{slot.label}</p>
                <p className="mt-1 text-[11px] text-gray-600">{slot.hint}</p>
                {image && slot.role === 'identity' && (
                  <select
                    aria-label="人物参考素材类型"
                    value={image.kind}
                    onChange={(event) => setKind(slot.role, event.target.value as ReferenceKind)}
                    className="mt-2 w-full rounded border border-gray-700 bg-gray-900 px-2 py-1 text-xs text-gray-300"
                  >
                    <option value="anime">动漫角色</option>
                    <option value="generated">AI 生成人物</option>
                    <option value="realPerson">真人人脸</option>
                  </select>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
