/**
 * 提示词工程知识库
 * 取材自主流图像/视频生成社区（Stable Diffusion、Midjourney、ComfyUI 等）
 * 常见的 prompt 工程技巧，整理为可一键应用的修饰词标签 + 技巧卡片。
 */

/** 一类可点击插入提示词的修饰词标签 */
export interface ModifierGroup {
  category: string
  icon: string
  /** 每个 modifier：label 中文展示，value 实际插入的英文 */
  modifiers: { label: string; value: string }[]
}

export const MODIFIER_GROUPS: ModifierGroup[] = [
  {
    category: '画质增强',
    icon: '💎',
    modifiers: [
      { label: '杰作', value: 'masterpiece' },
      { label: '最佳质量', value: 'best quality' },
      { label: '超精细', value: 'ultra-detailed' },
      { label: '8K', value: '8k' },
      { label: '锐利对焦', value: 'sharp focus' },
      { label: '繁复细节', value: 'intricate details' },
      { label: '获奖作品', value: 'award-winning' },
    ],
  },
  {
    category: '光照',
    icon: '💡',
    modifiers: [
      { label: '电影光', value: 'cinematic lighting' },
      { label: '体积光', value: 'volumetric lighting' },
      { label: '边缘光', value: 'rim light' },
      { label: '黄金时刻', value: 'golden hour' },
      { label: '柔光', value: 'soft diffused light' },
      { label: '戏剧阴影', value: 'dramatic shadows' },
      { label: '霓虹辉光', value: 'neon glow' },
      { label: '逆光', value: 'backlit' },
    ],
  },
  {
    category: '镜头构图',
    icon: '📷',
    modifiers: [
      { label: '广角', value: 'wide angle shot' },
      { label: '特写', value: 'close-up portrait' },
      { label: '低角度', value: 'dramatic low angle' },
      { label: '动态视角', value: 'dynamic angle' },
      { label: '景深虚化', value: 'depth of field, bokeh' },
      { label: '对称构图', value: 'symmetrical composition' },
      { label: '竖屏壁纸', value: 'vertical wallpaper composition' },
    ],
  },
  {
    category: '艺术风格',
    icon: '🎨',
    modifiers: [
      { label: '动漫key视觉', value: 'anime key visual, cel shading' },
      { label: '水彩', value: 'watercolor painting' },
      { label: '油画', value: 'oil painting' },
      { label: '概念艺术', value: 'concept art' },
      { label: '赛博朋克', value: 'cyberpunk aesthetic' },
      { label: '浮世绘', value: 'ukiyo-e style' },
      { label: '3D渲染', value: 'octane render, 3d' },
      { label: '蒸汽波', value: 'vaporwave' },
      { label: '吉卜力', value: 'ghibli inspired' },
    ],
  },
  {
    category: '氛围',
    icon: '🌫️',
    modifiers: [
      { label: '史诗', value: 'epic atmosphere' },
      { label: '宁静', value: 'serene and peaceful' },
      { label: '神秘', value: 'mysterious mood' },
      { label: '梦幻', value: 'dreamy ethereal' },
      { label: '忧郁', value: 'melancholic mood' },
      { label: '热血', value: 'high-energy, passionate' },
    ],
  },
]

/** 常用负面提示词预设（点击可填入负面框） */
export const NEGATIVE_PRESETS: { label: string; value: string }[] = [
  {
    label: '通用画质',
    value: 'low quality, blurry, lowres, jpeg artifacts, worst quality',
  },
  {
    label: '人物畸形',
    value: 'deformed, bad anatomy, extra fingers, fused fingers, mutated hands, malformed limbs',
  },
  { label: '水印文字', value: 'watermark, signature, text, logo, username' },
  { label: '多余主体', value: 'extra limbs, cloned face, duplicate, cropped' },
  {
    label: '背景模糊',
    value: 'blurry background, hazy background, out-of-focus background, low detail background',
  },
]

/** 提示词技巧卡片（“skill”知识） */
export interface TechniqueCard {
  title: string
  icon: string
  desc: string
  example?: string
}

export const TECHNIQUE_CARDS: TechniqueCard[] = [
  {
    title: '黄金结构公式',
    icon: '🧩',
    desc: '按「主体 + 场景 + 风格 + 光照 + 构图 + 质量」的顺序组织，模型理解最准。越靠前的词权重越高，把最重要的主体放最前面。',
    example:
      'a lone samurai, on a snowy mountain peak at dawn, anime key visual, golden rim light, dramatic low angle, masterpiece, 8k',
  },
  {
    title: '角色还原',
    icon: '🎭',
    desc: '想还原已知动漫/游戏角色：写出「角色全名 + 出处 + 标志性外观（发型/眼睛/服装/特征/招式特效）」，名字与细节叠加，识别度最高。',
    example:
      'Naruto Uzumaki from Naruto Shippuden, spiky blonde hair, blue eyes, whisker marks, orange and black jacket, glowing orange chakra aura',
  },
  {
    title: '负面提示词',
    icon: '🚫',
    desc: '把不想要的东西单独列进「负面提示词」框，能显著提升画质、修正崩坏的手部与解剖结构。这是 Stable Diffusion 社区最有效的技巧之一。',
    example: 'low quality, blurry, deformed, extra fingers, watermark, text',
  },
  {
    title: '规避内容审核',
    icon: '🛡️',
    desc: '免费模型对暴力/血腥词很敏感会直接拒绝。把「打斗/爆炸/武器」换成「对峙、能量光环、电弧、史诗对决」，既保留张力又能过审。',
    example: 'two rivals in a powerful standoff, glowing energy auras, arcs of electricity, epic cinematic atmosphere',
  },
  {
    title: '画质增强词',
    icon: '⚡',
    desc: '在结尾追加质量词能整体拉高观感：masterpiece、best quality、ultra-detailed、sharp focus、official key visual、trending on artstation。',
    example: 'masterpiece, best quality, ultra-detailed, sharp focus, official key visual',
  },
  {
    title: '比例与构图',
    icon: '📐',
    desc: '手机壁纸用竖屏 9:16，桌面壁纸用 16:9。在提示词里点明 “vertical/horizontal composition” 可减少主体被裁切。',
    example: 'vertical wallpaper composition, full body in frame, centered subject',
  },
]
