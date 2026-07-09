'use client'

import { useRef, useEffect, useState, useCallback } from 'react'
import { GIFEncoder, quantize, applyPalette } from 'gifenc'
import {
  drawHotspot,
  EFFECT_BRUSHES,
  EFFECT_COLORS,
  type EffectType,
  type Hotspot,
} from '@/lib/energyEffects'

const DURATION = 6000 // 一个循环 6 秒

const GIF_WIDTH = 480 // GIF 分辨率压到 480 宽：文件小、编码快，聊天/动态壁纸够用
const GIF_FPS = 12

type Ambient = 'none' | 'breathe' | 'particles' | 'rays'
type Exporting = null | 'video' | 'gif'

const AMBIENTS: { key: Ambient; label: string }[] = [
  { key: 'none', label: '⏹ 无' },
  { key: 'breathe', label: '🫧 呼吸' },
  { key: 'particles', label: '✨ 光斑' },
  { key: 'rays', label: '🌠 流光' },
]

interface Particle {
  x: number
  y: number
  r: number
  speed: number
  phase: number
  amp: number
}

let hotspotSeq = 0

/**
 * 免费动态壁纸：对静态图施加循环动效（Canvas 渲染），可实时预览并导出为
 * 视频（MediaRecorder）或循环 GIF（gifenc 纯前端编码）。全程本地渲染，零 API 成本。
 *
 * 两层动画：
 * 1) 整图环境动效（呼吸/光斑/流光）——氛围底
 * 2) 局部能量热点——在图上手动标出螺旋丸/雷切等位置，叠加旋转能量球/放电电弧
 */
export default function LiveWallpaper({
  imageUrl,
  onClose,
}: {
  imageUrl: string
  onClose: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const particlesRef = useRef<Particle[]>([])
  const rafRef = useRef<number>(0)
  const [ambient, setAmbient] = useState<Ambient>('breathe')
  const [ready, setReady] = useState(false)
  const [exporting, setExporting] = useState<Exporting>(null)
  const [gifProgress, setGifProgress] = useState(0)

  // 能量热点
  const [hotspots, setHotspots] = useState<Hotspot[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [brush, setBrush] = useState<EffectType>('orb')
  const [colorIdx, setColorIdx] = useState(0)
  // 用 ref 让渲染循环读到最新热点，避免每次编辑都重启 raf（否则动画会跳）
  const hotspotsRef = useRef<Hotspot[]>([])
  const draggingRef = useRef<string | null>(null)
  useEffect(() => {
    hotspotsRef.current = hotspots
  }, [hotspots])

  // 单帧渲染：t 为 [0,1) 的循环相位
  const drawFrame = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
      const img = imgRef.current
      if (!img) return
      ctx.clearRect(0, 0, w, h)

      // 缓入缓出的循环缩放（呼吸/流光带轻微缩放）
      const ease = 0.5 - 0.5 * Math.cos(2 * Math.PI * t)
      const scale =
        ambient === 'none' ? 1 : 1.06 + (ambient === 'breathe' ? 0.06 : 0.03) * ease
      const drift = ambient === 'rays' ? Math.sin(2 * Math.PI * t) * 0.02 : 0

      // 以 cover 方式铺满画布
      const ir = img.width / img.height
      const cr = w / h
      let dw = w * scale
      let dh = h * scale
      if (ir > cr) dw = dh * ir
      else dh = dw / ir
      const dx = (w - dw) / 2 + drift * w
      const dy = (h - dh) / 2
      ctx.drawImage(img, dx, dy, dw, dh)

      if (ambient === 'particles') {
        ctx.globalCompositeOperation = 'lighter'
        for (const p of particlesRef.current) {
          const py = (p.y - t * p.speed + 1) % 1
          const px = p.x + Math.sin(2 * Math.PI * (t + p.phase)) * p.amp
          const cx = px * w
          const cy = py * h
          const rad = p.r * w
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad)
          g.addColorStop(0, 'rgba(255,255,255,0.55)')
          g.addColorStop(0.4, 'rgba(180,230,255,0.25)')
          g.addColorStop(1, 'rgba(180,230,255,0)')
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.arc(cx, cy, rad, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalCompositeOperation = 'source-over'
      }

      if (ambient === 'rays') {
        const sweep = ((t * 1.4) % 1) * 1.6 - 0.3
        const gx = sweep * w
        const g = ctx.createLinearGradient(gx - w * 0.15, 0, gx + w * 0.15, h)
        g.addColorStop(0, 'rgba(255,255,255,0)')
        g.addColorStop(0.5, 'rgba(255,255,255,0.18)')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
        ctx.globalCompositeOperation = 'source-over'
      }

      // 局部能量热点（叠加在最上层）
      for (const hs of hotspotsRef.current) {
        drawHotspot(ctx, w, h, hs, t)
      }
      ctx.globalCompositeOperation = 'source-over'
    },
    [ambient]
  )

  // 加载图片 + 启动实时预览循环
  useEffect(() => {
    const img = new Image()
    img.onload = () => {
      imgRef.current = img
      const canvas = canvasRef.current
      if (!canvas) return
      const w = 1080
      const h = Math.round((w * img.height) / img.width)
      canvas.width = w
      canvas.height = h
      particlesRef.current = Array.from({ length: 46 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.004 + Math.random() * 0.02,
        speed: 0.1 + Math.random() * 0.5,
        phase: Math.random(),
        amp: 0.005 + Math.random() * 0.02,
      }))
      setReady(true)
    }
    img.src = imageUrl
    return () => cancelAnimationFrame(rafRef.current)
  }, [imageUrl])

  // 预览动画循环
  useEffect(() => {
    if (!ready) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const start = performance.now()
    const loop = (now: number) => {
      const t = ((now - start) % DURATION) / DURATION
      drawFrame(ctx, canvas.width, canvas.height, t)
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafRef.current)
  }, [ready, drawFrame])

  // ---- 热点交互（在舞台上点/拖）----
  const posFromEvent = useCallback((e: React.PointerEvent) => {
    const rect = stageRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0.5, y: 0.5 }
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    }
  }, [])

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (exporting) return
      const { x, y } = posFromEvent(e)
      // 命中已有热点 → 选中并拖动；否则在此新建
      const hit = [...hotspotsRef.current]
        .reverse()
        .find((hs) => Math.hypot((hs.x - x), (hs.y - y)) < Math.max(hs.r, 0.05))
      if (hit) {
        setSelectedId(hit.id)
        draggingRef.current = hit.id
      } else {
        const id = `hs-${Date.now()}-${hotspotSeq++}`
        const hs: Hotspot = {
          id,
          x,
          y,
          r: 0.13,
          type: brush,
          color: EFFECT_COLORS[colorIdx].rgb,
        }
        setHotspots((prev) => [...prev, hs])
        setSelectedId(id)
        draggingRef.current = id
      }
      stageRef.current?.setPointerCapture(e.pointerId)
    },
    [exporting, posFromEvent, brush, colorIdx]
  )

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      const id = draggingRef.current
      if (!id) return
      const { x, y } = posFromEvent(e)
      setHotspots((prev) => prev.map((hs) => (hs.id === id ? { ...hs, x, y } : hs)))
    },
    [posFromEvent]
  )

  const endDrag = useCallback(() => {
    draggingRef.current = null
  }, [])

  const selected = hotspots.find((hs) => hs.id === selectedId) || null

  const updateSelected = useCallback(
    (patch: Partial<Hotspot>) => {
      if (!selectedId) return
      setHotspots((prev) =>
        prev.map((hs) => (hs.id === selectedId ? { ...hs, ...patch } : hs))
      )
    },
    [selectedId]
  )

  const deleteSelected = useCallback(() => {
    if (!selectedId) return
    setHotspots((prev) => prev.filter((hs) => hs.id !== selectedId))
    setSelectedId(null)
  }, [selectedId])

  // 点色板：有选中就改选中的颜色，否则设为画笔颜色
  const pickColor = useCallback(
    (idx: number) => {
      setColorIdx(idx)
      if (selectedId) updateSelected({ color: EFFECT_COLORS[idx].rgb })
    },
    [selectedId, updateSelected]
  )

  const download = useCallback((blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    URL.revokeObjectURL(url)
  }, [])

  // 导出为视频（mp4 优先，抖音直接可传；否则 webm）
  const handleExportVideo = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas || exporting) return
    const mime = [
      'video/mp4;codecs=h264',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ].find((m) => MediaRecorder.isTypeSupported(m))
    if (!mime) {
      alert('当前浏览器不支持视频录制导出')
      return
    }
    const ext = mime.includes('mp4') ? 'mp4' : 'webm'
    setExporting('video')
    const stream = canvas.captureStream(30)
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 })
    const chunks: Blob[] = []
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    rec.onstop = () => {
      download(new Blob(chunks, { type: mime }), `live-wallpaper-${Date.now()}.${ext}`)
      setExporting(null)
    }
    rec.start()
    setTimeout(() => rec.state !== 'inactive' && rec.stop(), DURATION * 2)
  }, [exporting, download])

  // 导出为循环 GIF：离屏低分辨率逐帧编码（quantize 较重，分帧让出主线程）
  const handleExportGif = useCallback(async () => {
    const src = canvasRef.current
    if (!src || !imgRef.current || exporting) return
    setExporting('gif')
    setGifProgress(0)
    await new Promise((r) => setTimeout(r, 30))

    try {
      const w = GIF_WIDTH
      const h = Math.round((w * src.height) / src.width)
      const off = document.createElement('canvas')
      off.width = w
      off.height = h
      const ctx = off.getContext('2d', { willReadFrequently: true })
      if (!ctx) throw new Error('无法创建离屏画布')

      const frames = Math.round((DURATION / 1000) * GIF_FPS)
      const gif = GIFEncoder()
      for (let i = 0; i < frames; i++) {
        drawFrame(ctx, w, h, i / frames)
        const { data } = ctx.getImageData(0, 0, w, h)
        const palette = quantize(data, 256)
        const index = applyPalette(data, palette)
        gif.writeFrame(index, w, h, { palette, delay: Math.round(1000 / GIF_FPS) })
        setGifProgress(Math.round(((i + 1) / frames) * 100))
        if (i % 6 === 5) await new Promise((r) => setTimeout(r))
      }
      gif.finish()
      download(
        new Blob([gif.bytes().slice()], { type: 'image/gif' }),
        `live-wallpaper-${Date.now()}.gif`
      )
    } catch (e) {
      alert(`GIF 导出失败：${(e as Error).message}`)
    } finally {
      setExporting(null)
    }
  }, [exporting, drawFrame, download])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-sm flex-col overflow-y-auto rounded-2xl border border-neon-cyan/30 bg-dark-bg p-4 glow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold text-neon-cyan">✨ 动态壁纸（免费）</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white">
            ✕
          </button>
        </div>

        {/* 舞台：canvas + 热点标记 */}
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="relative mb-2 touch-none overflow-hidden rounded-xl border border-gray-800"
          style={{ cursor: exporting ? 'default' : 'crosshair' }}
        >
          <canvas ref={canvasRef} className="block w-full" />
          {hotspots.map((hs) => (
            <span
              key={hs.id}
              className={`pointer-events-none absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-[9px] ${
                hs.id === selectedId
                  ? 'border-neon-cyan bg-neon-cyan/30 text-white'
                  : 'border-white/60 bg-black/40 text-white/80'
              }`}
              style={{ left: `${hs.x * 100}%`, top: `${hs.y * 100}%` }}
            >
              {EFFECT_BRUSHES.find((br) => br.key === hs.type)?.label.slice(0, 2)}
            </span>
          ))}
        </div>

        {/* 能量特效画笔 */}
        <p className="mb-1 text-xs text-gray-400">
          🎯 能量特效 <span className="text-gray-600">点图片放置，可拖动</span>
        </p>
        <div className="mb-1.5 grid grid-cols-4 gap-1">
          {EFFECT_BRUSHES.map((br) => (
            <button
              key={br.key}
              onClick={() => setBrush(br.key)}
              title={br.hint}
              className={`rounded-lg border px-1 py-1.5 text-[11px] transition ${
                brush === br.key
                  ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
                  : 'border-gray-700 text-gray-400 hover:border-gray-500'
              }`}
            >
              {br.label}
            </button>
          ))}
        </div>
        {/* 颜色 */}
        <div className="mb-2 flex items-center gap-1.5">
          {EFFECT_COLORS.map((c, idx) => (
            <button
              key={c.name}
              onClick={() => pickColor(idx)}
              title={c.name}
              className={`h-6 w-6 rounded-full border-2 transition ${
                colorIdx === idx ? 'border-white' : 'border-transparent'
              }`}
              style={{ background: `rgb(${c.rgb.join(',')})` }}
            />
          ))}
          {hotspots.length > 0 && (
            <button
              onClick={() => {
                setHotspots([])
                setSelectedId(null)
              }}
              className="ml-auto text-[11px] text-gray-600 hover:text-red-400"
            >
              清空特效
            </button>
          )}
        </div>

        {/* 选中热点：调大小 / 删除 */}
        {selected && (
          <div className="mb-2 flex items-center gap-2 rounded-lg border border-gray-800 bg-gray-900/50 px-2 py-1.5">
            <span className="text-[11px] text-gray-400">大小</span>
            <input
              type="range"
              min={4}
              max={38}
              value={Math.round(selected.r * 100)}
              onChange={(e) => updateSelected({ r: Number(e.target.value) / 100 })}
              className="flex-1 accent-neon-cyan"
            />
            <button
              onClick={deleteSelected}
              className="rounded bg-gray-700/80 px-2 py-0.5 text-[11px] text-gray-200 hover:bg-red-600 hover:text-white"
            >
              删除
            </button>
          </div>
        )}

        {/* 环境动效 */}
        <p className="mb-1 text-xs text-gray-500">环境动效（底图氛围）</p>
        <div className="mb-3 grid grid-cols-4 gap-1">
          {AMBIENTS.map((a) => (
            <button
              key={a.key}
              onClick={() => setAmbient(a.key)}
              className={`rounded-lg border px-1 py-1 text-[11px] transition ${
                ambient === a.key
                  ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
                  : 'border-gray-700 text-gray-400 hover:border-gray-500'
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleExportVideo}
            disabled={!!exporting || !ready}
            className="flex-1 rounded-lg bg-gradient-to-r from-neon-cyan to-neon-purple px-3 py-2.5 text-sm font-semibold text-black disabled:opacity-40"
          >
            {exporting === 'video' ? '录制中…（约 12 秒）' : '⬇ 导出视频'}
          </button>
          <button
            onClick={handleExportGif}
            disabled={!!exporting || !ready}
            className="flex-1 rounded-lg border border-neon-cyan/60 px-3 py-2.5 text-sm font-semibold text-neon-cyan transition hover:bg-neon-cyan/10 disabled:opacity-40"
          >
            {exporting === 'gif' ? `编码中… ${gifProgress}%` : '⬇ 导出 GIF'}
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-gray-600">
          纯本地渲染，零 API 费用。能量特效会一起烘进导出的 GIF/视频。
          想让人物表情、姿态真正动起来，用画廊里的「🎬 AI 视频」。
        </p>
      </div>
    </div>
  )
}
