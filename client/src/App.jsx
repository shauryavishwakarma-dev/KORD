import { Suspense, useEffect, useState } from 'react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { ThemeProvider } from './context/ThemeContext'
import { PreferencesProvider } from './context/PreferencesContext'
import ErrorBoundary from './components/ErrorBoundary'
import SplashScreen from './components/SplashScreen'
import NotFoundPage from './components/NotFoundPage'
import AuthPage from './pages/AuthPage'
import ChatPage from './pages/ChatPage'
import { isSupabaseConfigured } from './lib/supabase'
import { lazyWithRetry } from './lib/lazyWithRetry'
import { brand, features } from './config/brand'

const DemoWorkspace = lazyWithRetry(() => import('./pages/DemoWorkspace'))
const InvitePreviewPage = lazyWithRetry(() => import('./pages/InvitePreviewPage'))

function MissingEnvScreen() {
  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-normal)] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[var(--bg-surface)] border border-white/[0.08] rounded-[8px] p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-3">
          <img src={brand.logoUrl} alt={brand.name} className="h-10 w-10 rounded-[8px] object-cover" />
          <div>
            <h1 className="text-base font-bold text-[var(--text-bright)]">{brand.name} Setup Required</h1>
            <p className="text-xs text-[var(--text-muted)]">Missing Supabase environment variables</p>
          </div>
        </div>
        <p className="text-sm text-[var(--text-normal)] leading-relaxed">
          Configure <code className="px-1.5 py-0.5 rounded bg-[var(--bg-base)] text-xs font-mono text-[var(--text-bright)]">VITE_SUPABASE_URL</code> and{' '}
          <code className="px-1.5 py-0.5 rounded bg-[var(--bg-base)] text-xs font-mono text-[var(--text-bright)]">VITE_SUPABASE_ANON_KEY</code>{' '}
          in your environment variables, then rebuild.
        </p>
      </div>
    </div>
  )
}

function PasswordRecoveryModal() {
  const { isPasswordRecovery, updatePassword, clearPasswordRecovery } = useAuth()
  const [newPassword, setNewPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isPasswordRecovery) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') clearPasswordRecovery()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isPasswordRecovery, clearPasswordRecovery])

  if (!isPasswordRecovery) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updatePassword(newPassword)
      setNewPassword('')
    } catch (err) {
      setError(err?.message || 'Failed to update password.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-recovery-title"
    >
      <div className="w-full max-w-sm bg-[var(--bg-surface)] border border-white/[0.08] rounded-[8px] p-5 space-y-4 shadow-2xl">
        <div>
          <h2 id="password-recovery-title" className="text-base font-bold text-[var(--text-primary)]">Reset Password</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Enter a new password for your {brand.name} account.
          </p>
        </div>
        {error && (
          <p className="text-xs text-[var(--danger)] bg-[var(--danger)]/10 border border-[var(--danger)]/30 rounded px-3 py-2">
            {error}
          </p>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6 chars)"
            className="w-full px-3 py-2 rounded bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-[var(--accent)]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={clearPasswordRecovery}
              className="px-3 py-1.5 rounded text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium disabled:opacity-50"
            >
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function AppContent() {
  const { session, loading } = useAuth()
  const [minDelayDone, setMinDelayDone] = useState(false)
  const [demoMode, setDemoMode] = useState(false)
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  )

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinDelayDone(true)
    }, 1400)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    document.title = `${brand.name} - Real-Time Chat, Servers & Voice`
  }, [])

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const inviteMatch = pathname.match(/^\/invite\/([A-Za-z0-9_-]+)\/?$/)
  const isNotFound = !inviteMatch && pathname !== '/' && pathname !== '/index.html'
  const showSplash = !isNotFound && !inviteMatch && !demoMode && (loading || !minDelayDone)

  const handleGoHome = () => {
    window.history.pushState({}, '', '/')
    setPathname('/')
  }

  if (inviteMatch) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[var(--bg-base)]" />}>
        <InvitePreviewPage code={inviteMatch[1]} onGoHome={handleGoHome} />
      </Suspense>
    )
  }

  if (isNotFound) {
    return <NotFoundPage onGoHome={handleGoHome} />
  }

  if (demoMode && features.enableDemoMode && !session) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[var(--bg-base)]" />}>
        <DemoWorkspace onExitDemo={() => setDemoMode(false)} />
      </Suspense>
    )
  }

  return (
    <>
      <SplashScreen isVisible={showSplash} />
      <PasswordRecoveryModal />
      {!loading && (session ? <ChatPage /> : <AuthPage onExploreDemo={() => setDemoMode(true)} />)}
    </>
  )
}

export default function App() {
  if (!isSupabaseConfigured) {
    return <MissingEnvScreen />
  }

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={domAnimation} strict>
          <ThemeProvider>
            <ToastProvider>
              <AuthProvider>
                <PreferencesProvider>
                  <AppContent />
                </PreferencesProvider>
              </AuthProvider>
            </ToastProvider>
          </ThemeProvider>
        </LazyMotion>
      </MotionConfig>
    </ErrorBoundary>
  )
}
