import { useEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { ThemeProvider } from './context/ThemeContext'
import ErrorBoundary from './components/ErrorBoundary'
import SplashScreen from './components/SplashScreen'
import AuthPage from './pages/AuthPage'
import ChatPage from './pages/ChatPage'
import { isSupabaseConfigured } from './lib/supabase'

function MissingEnvScreen() {
  return (
    <div className="min-h-screen bg-[#1E1F22] text-[#DBDEE1] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#2B2D31] border border-white/[0.08] rounded-[8px] p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Kord" className="h-10 w-10 rounded-[8px] object-cover" />
          <div>
            <h1 className="text-base font-bold text-[#F2F3F5]">Kord Setup Required</h1>
            <p className="text-xs text-[#949BA4]">Missing Supabase environment variables</p>
          </div>
        </div>
        <p className="text-sm text-[#DBDEE1] leading-relaxed">
          Add <code className="px-1.5 py-0.5 rounded bg-[#1E1F22] text-xs font-mono text-[#F2F3F5]">VITE_SUPABASE_URL</code> and{' '}
          <code className="px-1.5 py-0.5 rounded bg-[#1E1F22] text-xs font-mono text-[#F2F3F5]">VITE_SUPABASE_ANON_KEY</code>{' '}
          in your Vercel Project Settings → <strong>Environment Variables</strong>, then redeploy.
        </p>
      </div>
    </div>
  )
}

function AppContent() {
  const { session, loading } = useAuth()
  const [minDelayDone, setMinDelayDone] = useState(false)
  const [splashDismissed, setSplashDismissed] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinDelayDone(true)
    }, 1400)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!loading && minDelayDone && !splashDismissed) {
      setSplashDismissed(true)
    }
  }, [loading, minDelayDone, splashDismissed])

  const showSplash = !splashDismissed

  return (
    <>
      <SplashScreen isVisible={showSplash} />
      {!loading && (session ? <ChatPage /> : <AuthPage />)}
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
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <AppContent />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  )
}
