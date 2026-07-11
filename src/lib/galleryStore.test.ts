import { describe, expect, it } from 'vitest'
import { normalizeGalleryItem } from './galleryStore'

describe('normalizeGalleryItem', () => {
  it('migrates legacy wallpaper statuses without losing media', () => {
    expect(
      normalizeGalleryItem({
        id: 'legacy-1',
        prompt: 'legacy prompt',
        imageUrl: 'data:image/png;base64,AAAA',
        videoUrl: 'https://example.com/video.mp4',
        status: 'video',
      })
    ).toMatchObject({
      id: 'legacy-1',
      prompt: 'legacy prompt',
      imageUrl: 'data:image/png;base64,AAAA',
      videoUrl: 'https://example.com/video.mp4',
      status: 'VIDEO_SUCCEEDED',
    })
  })

  it('rejects malformed IndexedDB records instead of rendering them', () => {
    expect(normalizeGalleryItem({ status: 'image' })).toBeNull()
    expect(normalizeGalleryItem(null)).toBeNull()
  })
})
