import { useEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { ThemeProvider } from './context/ThemeContext'
import ErrorBoundary from './components/ErrorBoundary'
import SplashScreen from './components/SplashScreen'
import AuthPage from './pages/AuthPage'
import ChatPage from './pages/ChatPage'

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
