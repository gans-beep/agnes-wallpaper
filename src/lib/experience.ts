/**
 * 本地经验值 / 等级系统（纯函数，无副作用）
 * 数据通过 localStorage 持久化，仅存在用户本地浏览器。
 */

export interface XpStats {
  xp: number
  images: number // 累计生成图片数
  videos: number // 累计生成视频数
  prompts: number // 累计保存到提示词库的数量
}

export const EMPTY_STATS: XpStats = { xp: 0, images: 0, videos: 0, prompts: 0 }

/** 各类行为获得的经验值 */
export const XP_REWARD = {
  image: 10,
  video: 25,
  savePrompt: 5,
  useTechnique: 2,
} as const

/** 等级称号表（按累计 XP 升序） */
export const LEVELS: { min: number; title: string; icon: string }[] = [
  { min: 0, title: '新手绘师', icon: '🌱' },
  { min: 100, title: '见习画师', icon: '🎨' },
  { min: 250, title: '初级画师', icon: '🖌️' },
  { min: 500, title: '熟练画师', icon: '✨' },
  { min: 900, title: '高级画师', icon: '🔥' },
  { min: 1500, title: '资深艺术家', icon: '💎' },
  { min: 2400, title: '壁纸大师', icon: '👑' },
  { min: 3800, title: '幻想造物者', icon: '🌌' },
  { min: 6000, title: '传奇绘魂', icon: '⚡' },
  { min: 9999, title: '神级创作者', icon: '🏆' },
]

export interface LevelInfo {
  level: number // 从 1 开始
  title: string
  icon: string
  curXp: number // 本级已积累
  needXp: number // 本级升级所需总量（满级为 0）
  progress: number // 0~1
  isMax: boolean
}

/** 根据累计 XP 计算等级信息 */
export function levelInfo(xp: number): LevelInfo {
  let idx = 0
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].min) idx = i
  }
  const cur = LEVELS[idx]
  const next = LEVELS[idx + 1]
  const isMax = !next
  const curXp = xp - cur.min
  const needXp = isMax ? 0 : next.min - cur.min
  const progress = isMax ? 1 : Math.min(1, curXp / needXp)
  return {
    level: idx + 1,
    title: cur.title,
    icon: cur.icon,
    curXp,
    needXp,
    progress,
    isMax,
  }
}
