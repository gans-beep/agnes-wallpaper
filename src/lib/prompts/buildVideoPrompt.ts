import type { DirectorInput, DirectorPreset, DirectorPresetId } from './types'

export const DIRECTOR_PRESETS: Record<DirectorPresetId, DirectorPreset> = {
  'stable-motion': {
    id: 'stable-motion',
    label: '稳定微动',
    description: '优先保脸与服装一致，适合人物特写和动态壁纸。',
    subjectMotion: '人物保持正脸和原始姿态，只做一次自然眨眼与轻微呼吸',
    cameraMotion: '镜头极慢推进，画面稳定，不环绕人物',
    environmentMotion: '发梢、衣摆和空气粒子轻微连续运动',
    rhythm: '克制、连续、无突变，在 5 秒内完成一个自然循环',
  },
  'cinematic-camera': {
    id: 'cinematic-camera',
    label: '电影运镜',
    description: '增强纵深和电影感，适合环境较完整的中景。',
    subjectMotion: '人物缓慢抬眼并轻微调整重心，动作幅度小',
    cameraMotion: '镜头从中景平稳推进到近景，带轻微横向视差',
    environmentMotion: '前景遮挡物与远景雾气产生分层运动',
    rhythm: '前两秒建立场景，后三秒完成推进，运动连续平滑',
  },
  'energy-burst': {
    id: 'energy-burst',
    label: '能量爆发',
    description: '用环境与光效制造高潮，不让人物做高风险大动作。',
    subjectMotion: '人物稳定站立并收紧姿态，眼神增强，不转身不奔跑',
    cameraMotion: '镜头先静止后轻微快速推进，结尾稳定停住',
    environmentMotion: '能量光、碎屑、衣摆和空气扰动由弱到强向外扩散',
    rhythm: '前三秒蓄力，后两秒爆发，主体轮廓始终清晰',
  },
}

const baselineNegative = [
  '不要换脸',
  '不要改变发型、服装、道具和身份特征',
  '不要额外肢体、手指或人物',
  '不要突然转身、奔跑或大幅甩头',
  '不要剧烈抖动、快速环绕和无理由变焦',
  '不要文字、字幕、标志、水印和画面闪烁',
]

export function buildVideoPrompt(input: DirectorInput): string {
  const preset = DIRECTOR_PRESETS[input.preset]
  const customNegative = input.negative.trim()

  return [
    '保持输入首帧中的人物身份、脸部、发型、服装、道具、构图和光线连续一致。',
    `主体动作：${input.subjectMotion.trim() || preset.subjectMotion}。`,
    `镜头运动：${input.cameraMotion.trim() || preset.cameraMotion}。`,
    `环境动态：${input.environmentMotion.trim() || preset.environmentMotion}。`,
    `节奏：${input.rhythm.trim() || preset.rhythm}。`,
    `禁止：${[...baselineNegative, customNegative].filter(Boolean).join('；')}。`,
  ].join('\n')
}
