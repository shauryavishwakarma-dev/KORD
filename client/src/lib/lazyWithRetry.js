import { lazy } from 'react'

const RELOAD_KEY = 'kord_chunk_reload_at'

export function lazyWithRetry(importFn) {
  return lazy(async () => {
    try {
      return await importFn()
    } catch (firstErr) {
      // Retry once after a short delay in case of transient network hiccup or rollout
      await new Promise((r) => setTimeout(r, 250))
      try {
        return await importFn()
      } catch (secondErr) {
        const lastReload = Number(sessionStorage.getItem(RELOAD_KEY) || 0)
        const now = Date.now()
        // Auto-reload once if we haven't reloaded for a chunk error in the last 15s
        if (now - lastReload > 15_000) {
          sessionStorage.setItem(RELOAD_KEY, String(now))
          window.location.reload()
          return new Promise(() => {})
        }
        throw secondErr || firstErr
      }
    }
  })
}
