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
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.14 }}
          className="fixed top-5 right-5 z-[100] pointer-events-auto w-80 bg-[var(--bg-elevated)] border border-white/[0.1] shadow-xl rounded-xl p-4"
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
            <button
              type="button"
              onClick={declineCall}
              className="pointer-events-auto py-2 px-3 rounded-md bg-[var(--bg-base)] border border-white/10 text-[var(--danger)] hover:bg-[var(--danger)]/15 active:opacity-90 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Decline</span>
            </button>
            <button
              type="button"
              onClick={acceptCall}
              className="pointer-events-auto py-2 px-3 rounded-md bg-[var(--success)] text-white hover:opacity-90 active:opacity-90 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Accept</span>
            </button>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
