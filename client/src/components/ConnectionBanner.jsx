import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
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
        <motion.div
          initial={{ y: -28, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -28, opacity: 0 }}
          transition={{ duration: 0.18 }}
          className={`fixed top-0 inset-x-0 z-[80] h-7 flex items-center justify-center gap-2 text-[11px] font-medium border-b ${
            disconnected
              ? 'bg-zinc-900/95 border-white/10 text-zinc-200 backdrop-blur-xl'
              : 'bg-emerald-950/95 border-emerald-800/60 text-emerald-300 backdrop-blur-xl'
          }`}
        >
          {disconnected ? (
            <>
              <WifiOff className="h-3 w-3 text-zinc-400 animate-pulse" />
              <span>Reconnecting...</span>
            </>
          ) : (
            <>
              <Wifi className="h-3 w-3 text-emerald-400" />
              <span>Back online</span>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
