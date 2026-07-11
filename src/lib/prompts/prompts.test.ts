import { describe, expect, it } from 'vitest'
import { buildImagePrompt } from './buildImagePrompt'
import { buildVideoPrompt, DIRECTOR_PRESETS } from './buildVideoPrompt'
import { resolveImagePrompt } from './resolveImagePrompt'

describe('buildImagePrompt', () => {
  it('assigns a distinct purpose to identity, outfit and scene references', () => {
    const prompt = buildImagePrompt({
      subject: '一名年轻忍者在雨夜屋顶准备战斗',
      style: 'cinematic-real',
      hardConstraints: '保留金色短发、黑橙夹克和脸颊标记',
      references: [
        { id: '1', role: 'identity', name: 'face.png', dataUrl: 'data:image/png;base64,a', kind: 'anime' },
        { id: '2', role: 'outfit', name: 'coat.png', dataUrl: 'data:image/png;base64,b', kind: 'anime' },
        { id: '3', role: 'scene', name: 'roof.png', dataUrl: 'data:image/png;base64,c', kind: 'anime' },
      ],
    })

    expect(prompt).toContain('参考图 1（identity）只用于人物身份')
    expect(prompt).toContain('参考图 2（outfit）只用于服装、道具和姿态')
    expect(prompt).toContain('参考图 3（scene）只用于场景结构和构图')
    expect(prompt).toContain('同一光照、材质、边缘细节和色彩体系')
    expect(prompt).toContain('保留金色短发、黑橙夹克和脸颊标记')
  })

  it('does not invent reference instructions when no images were supplied', () => {
    const prompt = buildImagePrompt({
      subject: '原创女忍者站在竹林入口',
      style: 'cinematic-real',
      hardConstraints: '',
      references: [],
    })

    expect(prompt).not.toContain('参考图 1')
    expect(prompt).toContain('9:16 vertical composition')
  })
})

describe('resolveImagePrompt', () => {
  it('uses a creator-edited prompt instead of the generated default', () => {
    expect(
      resolveImagePrompt({
        generatedPrompt: '系统优化后的提示词',
        editedPrompt: '创作者修改后的最终提示词',
      })
    ).toBe('创作者修改后的最终提示词')
  })

  it('falls back to the generated prompt before the creator edits it', () => {
    expect(
      resolveImagePrompt({
        generatedPrompt: '系统优化后的提示词',
        editedPrompt: '   ',
      })
    ).toBe('系统优化后的提示词')
  })
})

describe('buildVideoPrompt', () => {
  it('separates subject, camera and environment motion from guardrails', () => {
    const prompt = buildVideoPrompt({
      preset: 'stable-motion',
      subjectMotion: '人物缓慢抬眼，保持正脸',
      cameraMotion: '镜头缓慢推进',
      environmentMotion: '雨滴和衣摆轻微运动',
      rhythm: '克制、连续、5 秒完成',
      negative: '不要张嘴说话',
    })

    expect(prompt).toContain('主体动作：人物缓慢抬眼，保持正脸')
    expect(prompt).toContain('镜头运动：镜头缓慢推进')
    expect(prompt).toContain('环境动态：雨滴和衣摆轻微运动')
    expect(prompt).toContain('禁止：')
    expect(prompt).toContain('不要换脸')
    expect(prompt).toContain('不要张嘴说话')
  })

  it('keeps presets generic instead of hard-coding a copyrighted character', () => {
    expect(JSON.stringify(DIRECTOR_PRESETS)).not.toMatch(/鸣人|佐助|火影/)
    expect(Object.keys(DIRECTOR_PRESETS)).toEqual([
      'stable-motion',
      'cinematic-camera',
      'energy-burst',
    ])
  })
})
