/**
 * 程序化能量特效（纯函数，Canvas 2D）。
 * 用于在静态图的局部"热点"位置叠加动画：螺旋丸(旋转聚焦)、雷切(电弧放电)、火焰、光环。
 * 全部按归一化半径 r（相对画布宽度）绘制，因此同一份代码在预览(1080宽)和 GIF(480宽)下都对。
 * t 为 [0,1) 的循环相位；所有动画在 t=0 与 t=1 处衔接，保证 GIF 无缝循环。
 */

export type EffectType = 'orb' | 'lightning' | 'flame' | 'aura'

export interface Hotspot {
  id: string
  x: number // 归一化 0..1（相对画布宽）
  y: number // 归一化 0..1（相对画布高）
  r: number // 归一化半径（相对画布宽）
  type: EffectType
  color: [number, number, number]
}

export const EFFECT_BRUSHES: { key: EffectType; label: string; hint: string }[] = [
  { key: 'orb', label: '🌀 能量球', hint: '螺旋丸：旋转聚焦、脉冲变大' },
  { key: 'lightning', label: '⚡ 电弧', hint: '雷切：不停放电闪烁' },
  { key: 'flame', label: '🔥 火焰', hint: '升腾火焰' },
  { key: 'aura', label: '💫 光环', hint: '脉冲光环' },
]

export const EFFECT_COLORS: { name: string; rgb: [number, number, number] }[] = [
  { name: '蓝', rgb: [90, 150, 255] },
  { name: '青', rgb: [120, 230, 255] },
  { name: '紫', rgb: [180, 120, 255] },
  { name: '红', rgb: [255, 90, 90] },
  { name: '金', rgb: [255, 205, 120] },
]

/** 确定性随机（同一 seed 出同一序列）——让电弧闪烁可控且可循环 */
function mulberry32(seed: number) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function easeInOut(x: number): number {
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}

const TAU = Math.PI * 2

/** 中点位移法生成锯齿闪电折线 */
function jaggedPath(
  x0: number, y0: number, x1: number, y1: number,
  rng: () => number, depth: number, disp: number
): { x: number; y: number }[] {
  if (depth <= 0) return [{ x: x0, y: y0 }, { x: x1, y: y1 }]
  const mx = (x0 + x1) / 2
  const my = (y0 + y1) / 2
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy) || 1
  const off = (rng() - 0.5) * disp
  const cx = mx + (-dy / len) * off
  const cy = my + (dx / len) * off
  const left = jaggedPath(x0, y0, cx, cy, rng, depth - 1, disp * 0.5)
  const right = jaggedPath(cx, cy, x1, y1, rng, depth - 1, disp * 0.5)
  return left.slice(0, -1).concat(right)
}

function strokePath(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]) {
  ctx.beginPath()
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.stroke()
}

/** 螺旋丸：旋转的螺旋能量球，周期性聚焦变大后闪一下 */
function drawOrb(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number,
  rgb: [number, number, number], t: number
) {
  const [r, g, b] = rgb
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  // 每个循环聚焦 2 次：能量从小长到大，峰值处闪光
  const charge = (t * 2) % 1
  const scale = 0.62 + 0.5 * easeInOut(charge)
  const rr = R * scale
  const flare = Math.max(0, 1 - Math.abs(charge - 0.82) / 0.18) // 峰值附近的闪光

  // 核心辉光
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr)
  core.addColorStop(0, `rgba(255,255,255,${0.85 + 0.15 * flare})`)
  core.addColorStop(0.35, `rgba(${r},${g},${b},0.7)`)
  core.addColorStop(1, `rgba(${r},${g},${b},0)`)
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(cx, cy, rr, 0, TAU)
  ctx.fill()

  // 旋转的双臂螺旋（每循环整数圈，保证无缝）
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(TAU * t * 2)
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1.5, R * 0.05)
  for (let arm = 0; arm < 2; arm++) {
    ctx.rotate(Math.PI)
    const pts: { x: number; y: number }[] = []
    const steps = 44
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      const th = f * 1.7 * TAU
      const rad = f * rr * 0.92
      pts.push({ x: Math.cos(th) * rad, y: Math.sin(th) * rad })
    }
    ctx.strokeStyle = `rgba(255,255,255,0.5)`
    strokePath(ctx, pts)
  }
  ctx.restore()

  // 峰值闪光环
  if (flare > 0.01) {
    ctx.strokeStyle = `rgba(255,255,255,${0.6 * flare})`
    ctx.lineWidth = Math.max(1.5, R * 0.04)
    ctx.beginPath()
    ctx.arc(cx, cy, rr * 1.02, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}

/** 雷切：从中心向外的锯齿电弧，快速闪烁放电 */
function drawLightning(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number,
  rgb: [number, number, number], t: number
) {
  const [r, g, b] = rgb
  const flickers = 12 // 每循环闪 12 次
  const step = Math.floor(t * flickers)
  const rng = mulberry32(step * 9301 + Math.round(cx * 13 + cy * 7))
  const flick = 0.5 + 0.5 * rng()

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // 中心放电辉光
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.9)
  glow.addColorStop(0, `rgba(255,255,255,${0.75 * flick})`)
  glow.addColorStop(0.4, `rgba(${r},${g},${b},${0.45 * flick})`)
  glow.addColorStop(1, `rgba(${r},${g},${b},0)`)
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.9, 0, TAU)
  ctx.fill()

  // 5 条随机分叉电弧
  const bolts = 5
  for (let k = 0; k < bolts; k++) {
    const ang = rng() * TAU
    const len = R * (0.9 + rng() * 0.9)
    const ex = cx + Math.cos(ang) * len
    const ey = cy + Math.sin(ang) * len
    const pts = jaggedPath(cx, cy, ex, ey, rng, 4, len * 0.35)
    // 外层宽辉光
    ctx.strokeStyle = `rgba(${r},${g},${b},${0.5 * flick})`
    ctx.lineWidth = Math.max(3, R * 0.06)
    strokePath(ctx, pts)
    // 内层亮芯
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * flick})`
    ctx.lineWidth = Math.max(1, R * 0.02)
    strokePath(ctx, pts)
  }
  ctx.restore()
}

/** 火焰：向上升腾并淡出的火舌 */
function drawFlame(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number,
  rgb: [number, number, number], t: number
) {
  const [r, g, b] = rgb
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const tongues = 16
  for (let i = 0; i < tongues; i++) {
    const rng = mulberry32(i * 131 + 7)
    const life = (t * (0.6 + rng() * 0.6) + rng()) % 1 // 0→1 上升生命周期
    const spread = (rng() - 0.5) * R * 0.8 * (1 - life)
    const px = cx + spread
    const py = cy + R * 0.35 - life * R * 1.5
    const rad = R * 0.32 * (1 - life)
    if (rad <= 0) continue
    const a = (1 - life) * 0.6
    const grd = ctx.createRadialGradient(px, py, 0, px, py, rad)
    grd.addColorStop(0, `rgba(255,255,255,${a})`)
    grd.addColorStop(0.5, `rgba(${r},${g},${b},${a * 0.8})`)
    grd.addColorStop(1, `rgba(${r},${g},${b},0)`)
    ctx.fillStyle = grd
    ctx.beginPath()
    ctx.arc(px, py, rad, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

/** 光环：脉冲的同心光环 */
function drawAura(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number,
  rgb: [number, number, number], t: number
) {
  const [r, g, b] = rgb
  const e = 0.5 - 0.5 * Math.cos(TAU * t * 2) // 脉冲
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  // 柔和核心
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * (0.7 + 0.3 * e))
  core.addColorStop(0, `rgba(${r},${g},${b},${0.35 + 0.25 * e})`)
  core.addColorStop(1, `rgba(${r},${g},${b},0)`)
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(cx, cy, R * (0.7 + 0.3 * e), 0, TAU)
  ctx.fill()
  // 两道脉冲环
  for (const ring of [0.6, 1.0]) {
    const rad = R * ring * (0.8 + 0.3 * e)
    ctx.strokeStyle = `rgba(${r},${g},${b},${(0.6 - ring * 0.3) * (0.4 + 0.6 * e)})`
    ctx.lineWidth = Math.max(1.5, R * 0.04)
    ctx.beginPath()
    ctx.arc(cx, cy, rad, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}

/** 按类型绘制单个热点 */
export function drawHotspot(
  ctx: CanvasRenderingContext2D, w: number, h: number, hs: Hotspot, t: number
) {
  const cx = hs.x * w
  const cy = hs.y * h
  const R = hs.r * w
  if (R <= 0) return
  switch (hs.type) {
    case 'orb': return drawOrb(ctx, cx, cy, R, hs.color, t)
    case 'lightning': return drawLightning(ctx, cx, cy, R, hs.color, t)
    case 'flame': return drawFlame(ctx, cx, cy, R, hs.color, t)
    case 'aura': return drawAura(ctx, cx, cy, R, hs.color, t)
  }
}
