/**
 * Lightweight zero-overhead error telemetry.
 * Inactive unless VITE_SENTRY_DSN is configured in environment variables.
 */

const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN || ''

function parseDsn(dsn) {
  try {
    const u = new URL(dsn)
    const publicKey = u.username
    const projectId = u.pathname.replace(/^\/+/, '')
    if (!publicKey || !projectId) return null
    return {
      endpoint: `${u.protocol}//${u.host}/api/${projectId}/store/?sentry_key=${publicKey}&sentry_version=7`,
    }
  } catch {
    return null
  }
}

export function reportError(error, context = {}) {
  if (!SENTRY_DSN) return
  const parsed = parseDsn(SENTRY_DSN)
  if (!parsed) return

  const message = error instanceof Error ? error.message : String(error || 'Unknown error')
  const stack = error instanceof Error ? error.stack : undefined

  const payload = {
    level: 'error',
    platform: 'javascript',
    message,
    extra: { ...context, stack, url: typeof window !== 'undefined' ? window.location.href : '' },
    timestamp: Math.floor(Date.now() / 1000),
  }

  try {
    fetch(parsed.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // never throw from telemetry
  }
}

export function initTelemetry() {
  if (!SENTRY_DSN || typeof window === 'undefined') return
  window.addEventListener('error', (event) => {
    reportError(event.error || event.message, { source: 'window.onerror' })
  })
  window.addEventListener('unhandledrejection', (event) => {
    reportError(event.reason, { source: 'unhandledrejection' })
  })
}
