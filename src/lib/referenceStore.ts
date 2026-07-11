'use client'

import type { ReferenceImage } from './providers/types'

const DB_NAME = 'agnes-content-studio'
const STORE = 'reference-images'

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function loadReferenceImages(): Promise<ReferenceImage[]> {
  try {
    const db = await openDB()
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll()
      request.onsuccess = () => resolve((request.result as ReferenceImage[]) || [])
      request.onerror = () => reject(request.error)
    })
  } catch {
    return []
  }
}

export async function saveReferenceImages(images: ReferenceImage[]): Promise<void> {
  try {
    const db = await openDB()
    const transaction = db.transaction(STORE, 'readwrite')
    const store = transaction.objectStore(STORE)
    store.clear()
    images.forEach((image) => store.put(image))
  } catch {
    // IndexedDB may be unavailable in private browsing; in-memory state still works.
  }
}
