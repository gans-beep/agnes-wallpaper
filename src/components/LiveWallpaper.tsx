'use client'

import { useRef, useEffect, useState, useCallback } from 'react'
import { GIFEncoder, quantize, applyPalette } from 'gifenc'

const DURATION = 6000 // 一个循环 6 秒

const GIF_WIDTH = 480 // GIF 分辨率压到 480 宽：文件小、编码快，聊天/动态壁纸够用
const GIF_FPS = 12

type Effect = 'breathe' | 'particles' | 'rays'
type Exporting = null | 'video' | 'gif'

const EFFECTS: { key: Effect; label: string }[] = [
  { key: 'breathe', label: '🫧 呼吸缩放' },
  { key: 'particles', label: '✨ 光斑漂浮' },
  { key: 'rays', label: '🌠 流光扫过' },
]

interface Particle {
  x: number
  y: number
  r: number
  speed: number
  phase: number
  amp: number
}

/**
 * 免费动态壁纸：对静态图施加循环动效（Canvas 渲染），
 * 可实时预览并导出为视频（MediaRecorder）或循环 GIF（gifenc 纯前端编码）。
 * 全程本地渲染，零 API 成本。
 */
export default function LiveWallpaper({
  imageUrl,
  onClose,
}: {
  imageUrl: string
  onClose: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const particlesRef = useRef<Particle[]>([])
  const rafRef = useRef<number>(0)
  const [effect, setEffect] = useState<Effect>('particles')
  const [ready, setReady] = useState(false)
  const [exporting, setExporting] = useState<Exporting>(null)
  const [gifProgress, setGifProgress] = useState(0)

  // 单帧渲染：t 为 [0,1) 的循环相位
  const drawFrame = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
      const img = imgRef.current
      if (!img) return
      ctx.clearRect(0, 0, w, h)

      // 缓入缓出的循环缩放（所有效果都带）
      const ease = 0.5 - 0.5 * Math.cos(2 * Math.PI * t)
      const scale = 1.06 + 0.06 * ease
      const drift = effect === 'rays' ? Math.sin(2 * Math.PI * t) * 0.02 : 0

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

      if (effect === 'particles') {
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

      if (effect === 'rays') {
        // 斜向流光扫过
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
    },
    [effect]
  )

  // 加载图片 + 启动实时预览循环
  useEffect(() => {
    const img = new Image()
    img.onload = () => {
      imgRef.current = img
      const canvas = canvasRef.current
      if (!canvas) return
      // 竖屏画布，1080 宽度更适配抖音/手机壁纸
      const w = 1080
      const h = Math.round((w * img.height) / img.width)
      canvas.width = w
      canvas.height = h
      // 生成光斑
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
    // 录满两个循环，导出的视频循环更顺
    setTimeout(() => rec.state !== 'inactive' && rec.stop(), DURATION * 2)
  }, [exporting, download])

  // 导出为循环 GIF：离屏低分辨率逐帧编码（quantize 较重，分帧让出主线程）
  const handleExportGif = useCallback(async () => {
    const src = canvasRef.current
    if (!src || !imgRef.current || exporting) return
    setExporting('gif')
    setGifProgress(0)
    await new Promise((r) => setTimeout(r, 30)) // 先让按钮态渲染出来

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
        className="flex max-h-[92vh] w-full max-w-sm flex-col rounded-2xl border border-neon-cyan/30 bg-dark-bg p-4 glow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold text-neon-cyan">✨ 动态壁纸（免费）</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white">
            ✕
          </button>
        </div>

        <div className="mb-3 overflow-hidden rounded-xl border border-gray-800">
          <canvas ref={canvasRef} className="block w-full" />
        </div>

        <p className="mb-1.5 text-xs text-gray-500">动效</p>
        <div className="mb-3 flex gap-1.5">
          {EFFECTS.map((e) => (
            <button
              key={e.key}
              onClick={() => setEffect(e.key)}
              className={`flex-1 rounded-lg border px-2 py-1.5 text-xs transition ${
                effect === e.key
                  ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
                  : 'border-gray-700 text-gray-400 hover:border-gray-500'
              }`}
            >
              {e.label}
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
          纯本地渲染，零 API 费用。视频优先 mp4（可传抖音），GIF 为 480p 无限循环
          （适合微信表情/动态图床）。
        </p>
      </div>
    </div>
  )
}
