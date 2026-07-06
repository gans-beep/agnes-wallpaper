'use client'

import type { WallpaperItem } from '@/components/WallpaperGallery'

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
export async function loadGallery(): Promise<WallpaperItem[]> {
  try {
    const db = await openDB()
    return await new Promise((resolve, reject) => {
      const req = tx(db, 'readonly').getAll()
      req.onsuccess = () => {
        const items = (req.result as WallpaperItem[]) || []
        items.sort((a, b) => (a.id < b.id ? 1 : -1))
        resolve(items)
      }
      req.onerror = () => reject(req.error)
    })
  } catch {
    return []
  }
}

export async function putGalleryItem(item: WallpaperItem): Promise<void> {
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
