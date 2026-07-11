'use client'

import type { CostEstimate, ProviderId } from './providers/types'

export type ProductionStatus =
  | 'IMAGE_READY'
  | 'VIDEO_PENDING'
  | 'VIDEO_SUCCEEDED'
  | 'FAILED'

export interface ProductionItem {
  id: string
  prompt: string
  imageUrl: string
  videoUrl?: string
  status: ProductionStatus
  provider?: ProviderId
  model?: string
  estimatedCost?: CostEstimate
  actualCostCny?: number
  durationMs?: number
  createdAt: number
  error?: string
}

/**
 * 生成历史持久化：用 IndexedDB 存（base64 图片体积大，localStorage 5MB 装不下）。
 * 每条作品一条记录，key=id。
 */
const DB_NAME = 'agnes-wallpaper'
const STORE = 'gallery'

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function tx(db: IDBDatabase, mode: IDBTransactionMode) {
  return db.transaction(STORE, mode).objectStore(STORE)
}

/** 读取全部历史，按 id（时间戳前缀）倒序，最新在前 */
export function normalizeGalleryItem(value: unknown): ProductionItem | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  if (typeof item.id !== 'string' || typeof item.prompt !== 'string') return null
  if (typeof item.imageUrl !== 'string' || !item.imageUrl) return null

  const legacyStatuses: Record<string, ProductionStatus> = {
    image: 'IMAGE_READY',
    'video-loading': 'VIDEO_PENDING',
    video: 'VIDEO_SUCCEEDED',
    error: 'FAILED',
  }
  const status =
    typeof item.status === 'string'
      ? legacyStatuses[item.status] || item.status
      : 'IMAGE_READY'
  if (!['IMAGE_READY', 'VIDEO_PENDING', 'VIDEO_SUCCEEDED', 'FAILED'].includes(status)) {
    return null
  }

  return {
    ...(item as unknown as ProductionItem),
    status: status as ProductionStatus,
    createdAt:
      typeof item.createdAt === 'number'
        ? item.createdAt
        : Number.parseInt(item.id.split('-')[0], 10) || Date.now(),
  }
}

export async function loadGallery(): Promise<ProductionItem[]> {
  try {
    const db = await openDB()
    return await new Promise((resolve, reject) => {
      const req = tx(db, 'readonly').getAll()
      req.onsuccess = () => {
        const items = ((req.result as unknown[]) || [])
          .map(normalizeGalleryItem)
          .filter((item): item is ProductionItem => item != null)
        items.sort((a, b) => (a.id < b.id ? 1 : -1))
        resolve(items)
      }
      req.onerror = () => reject(req.error)
    })
  } catch {
    return []
  }
}

export async function putGalleryItem(item: ProductionItem): Promise<void> {
  try {
    const db = await openDB()
    tx(db, 'readwrite').put(item)
  } catch {
    /* 隐私模式等无 IndexedDB → 忽略，仅内存保存 */
  }
}

export async function deleteGalleryItem(id: string): Promise<void> {
  try {
    const db = await openDB()
    tx(db, 'readwrite').delete(id)
  } catch {
    /* ignore */
  }
}

export async function clearGallery(): Promise<void> {
  try {
    const db = await openDB()
    tx(db, 'readwrite').clear()
  } catch {
    /* ignore */
  }
}
