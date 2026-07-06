'use client'

import { useState, useEffect, useCallback } from 'react'

/**
 * 持久化到 localStorage 的 state。
 * 为避免 SSR 注水不一致：首屏用 initial，挂载后再从 localStorage 读取真实值。
 */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw != null) setValue(JSON.parse(raw) as T)
    } catch {
      /* 忽略损坏数据 */
    }
    setHydrated(true)
  }, [key])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* 忽略写入失败（如隐私模式） */
    }
  }, [key, value, hydrated])

  const update = useCallback(
    (next: T | ((prev: T) => T)) => setValue(next),
    []
  )

  return [value, update, hydrated] as const
}
