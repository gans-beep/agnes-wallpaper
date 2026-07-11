import type { ReferenceRole } from '@/lib/providers/types'
import type { ImagePromptInput } from './types'

const roleInstructions: Record<ReferenceRole, string> = {
  identity: '只用于人物身份、脸部结构、发型和标志性特征，不复制原图背景',
  outfit: '只用于服装、道具和姿态，不改变人物身份与场景',
  scene: '只用于场景结构和构图，不复制其中人物的身份与服装',
}

export function buildImagePrompt(input: ImagePromptInput): string {
  const referenceLines = input.references.map(
    (reference, index) =>
      `参考图 ${index + 1}（${reference.role}）${roleInstructions[reference.role]}。`
  )
  const constraints = input.hardConstraints.trim()

  return [
    '创作目标：将以下创意转译成具有真实摄影可信度的电影级真人画面。',
    `主体与场景：${input.subject.trim()}。`,
    '画面风格：cinematic live-action adaptation, photorealistic skin and fabric, believable anatomy, production design, dramatic but natural lighting, sharp subject and detailed background。',
    '构图：9:16 vertical composition，主体完整，适合短视频首帧和手机封面，上下保留安全区。',
    ...referenceLines,
    ...(referenceLines.length
      ? ['统一重绘：人物、脸、服装、道具和背景必须处于同一光照、材质、边缘细节和色彩体系；禁止照片脸贴背景、绿幕抠图感和局部画风割裂。']
      : []),
    ...(constraints ? [`不可变更的硬约束：${constraints}。`] : []),
    '质量要求：五官稳定、双手自然、服装结构清楚、环境有空间层次；不要额外人物、额外肢体、文字、字幕、标志、水印、二维码或 UI。',
  ].join('\n')
}
