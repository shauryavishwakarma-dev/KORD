import { AnimatePresence, m } from 'framer-motion'
import { Phone, PhoneOff, Video } from 'lucide-react'
import { useCall } from '../context/CallContext'

export default function IncomingCallModal() {
  const { incomingCall, acceptCall, declineCall } = useCall()

  return (
    <AnimatePresence>
      {incomingCall && (
        <m.div
          role="dialog"
          aria-modal="true"
          aria-label={`Incoming ${incomingCall.callType === 'video' ? 'video' : 'voice'} call from ${incomingCall.caller?.username || 'caller'}`}
          initial={{ opacity: 0, y: -16, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          className="fixed top-5 right-5 z-[100] pointer-events-auto w-80 obsidian-elevated backdrop-blur-xl rounded-2xl p-4"
        >
          <div className="flex items-center gap-3.5 mb-4">
            <div className="relative h-12 w-12 flex items-center justify-center shrink-0">
              <span className="absolute inset-0 rounded-full border border-white/30 call-sonar-ring" />
              <span className="absolute inset-0 rounded-full border border-white/20 call-sonar-ring-delay" />
              <div className="relative h-11 w-11 rounded-full bg-[#18181d] border border-white/20 text-white text-sm font-bold uppercase flex items-center justify-center">
                {incomingCall.caller?.username?.slice(0, 2) || '?'}
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">
                {incomingCall.caller?.username || 'Incoming Call'}
              </p>
              <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                {incomingCall.callType === 'video' ? (
                  <Video className="h-3 w-3" />
                ) : (
                  <Phone className="h-3 w-3" />
                )}
                <span>
                  Incoming {incomingCall.callType === 'video' ? 'Video' : 'Voice'} Call...
                </span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <m.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={declineCall}
              className="pointer-events-auto py-2 px-3 rounded-xl bg-[#141418] border border-white/10 text-red-400 hover:bg-red-950/40 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Decline</span>
            </m.button>
            <m.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={acceptCall}
              className="pointer-events-auto py-2 px-3 rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Accept</span>
            </m.button>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
