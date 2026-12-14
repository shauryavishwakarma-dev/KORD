import { useEffect, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { WifiOff, Wifi } from 'lucide-react'

export default function ConnectionBanner({ realtimeStatus }) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [showBackOnline, setShowBackOnline] = useState(false)
  const [wasDisconnected, setWasDisconnected] = useState(false)

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const isRealtimeDown =
    realtimeStatus === 'CHANNEL_ERROR' ||
    realtimeStatus === 'TIMED_OUT' ||
    realtimeStatus === 'CLOSED'

  const disconnected = !isOnline || isRealtimeDown

  useEffect(() => {
    if (disconnected) {
      setWasDisconnected(true)
      setShowBackOnline(false)
    } else if (wasDisconnected) {
      setShowBackOnline(true)
      const timer = setTimeout(() => {
        setShowBackOnline(false)
        setWasDisconnected(false)
      }, 2500)
      return () => clearTimeout(timer)
    }
  }, [disconnected, wasDisconnected])

  return (
    <AnimatePresence>
      {(disconnected || showBackOnline) && (
        <m.div
          initial={{ y: -28, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -28, opacity: 0 }}
          transition={{ duration: 0.18 }}
          className={`fixed top-0 inset-x-0 z-[80] h-7 flex items-center justify-center gap-2 text-[11px] font-medium border-b ${
            disconnected
              ? 'bg-[#111214] border-white/[0.08] text-[var(--text-normal)]'
              : 'bg-[#1A2E22] border-[var(--success)]/40 text-[var(--success)]'
          }`}
        >
          {disconnected ? (
            <>
              <WifiOff className="h-3 w-3 text-[var(--text-muted)] animate-pulse" />
              <span>Reconnecting...</span>
            </>
          ) : (
            <>
              <Wifi className="h-3 w-3 text-[var(--success)]" />
              <span>Back online</span>
            </>
          )}
        </m.div>
      )}
    </AnimatePresence>
  )
}
