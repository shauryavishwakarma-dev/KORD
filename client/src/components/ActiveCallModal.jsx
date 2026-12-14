import { useEffect, useRef, useState } from 'react'
import { m } from 'framer-motion'
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  Minimize2,
  Maximize2,
  PhoneOff,
  GripHorizontal,
} from 'lucide-react'
import { useCall } from '../context/CallContext'
import { formatDuration } from '../lib/formatters'

export default function ActiveCallModal() {
  const {
    activeCall,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    isScreenSharing,
    isMinimized,
    setIsMinimized,
    endCall,
    toggleMute,
    toggleCamera,
    toggleScreenShare,
  } = useCall()

  const [elapsed, setElapsed] = useState(0)
  const [pipOffset, setPipOffset] = useState({ x: 0, y: 0 })
  const pipDragRef = useRef(null)
  const localVideoRef = useRef(null)
  const remoteVideoRef = useRef(null)
  const remoteAudioRef = useRef(null)
  const constraintsRef = useRef(null)

  useEffect(() => {
    if (!activeCall?.startedAt) {
      setElapsed(0)
      return
    }
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - activeCall.startedAt) / 1000))
    }, 1000)
    return () => clearInterval(timer)
  }, [activeCall?.startedAt])

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream
    }
  }, [localStream, isMinimized, activeCall?.callId])

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream
    }
  }, [remoteStream, isMinimized, activeCall?.callId])

  if (!activeCall) return null

  const isVideo = activeCall.callType === 'video' || isScreenSharing

  if (isMinimized) {
    return (
      <>
        <div
          ref={constraintsRef}
          className="fixed inset-4 pointer-events-none z-50"
        />
        <m.div
          role="dialog"
          aria-modal="false"
          aria-label={`Active call with ${activeCall.peer?.username || 'peer'}`}
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{ transform: `translate3d(${pipOffset.x}px, ${pipOffset.y}px, 0)` }}
          onPointerDown={(e) => {
            if (e.target.closest('button')) return
            e.currentTarget.setPointerCapture(e.pointerId)
            pipDragRef.current = { startX: e.clientX - pipOffset.x, startY: e.clientY - pipOffset.y }
          }}
          onPointerMove={(e) => {
            if (!pipDragRef.current) return
            setPipOffset({ x: e.clientX - pipDragRef.current.startX, y: e.clientY - pipDragRef.current.startY })
          }}
          onPointerUp={() => {
            pipDragRef.current = null
          }}
          onPointerCancel={() => {
            pipDragRef.current = null
          }}
          className="fixed bottom-5 right-5 z-50 w-72 bg-[var(--bg-elevated)] border border-white/[0.08] shadow-xl rounded-xl p-3 space-y-2.5 cursor-grab active:cursor-grabbing touch-none"
        >
          <audio ref={remoteAudioRef} autoPlay playsInline />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <GripHorizontal className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {activeCall.peer?.username}
                </p>
                <p className="text-[11px] text-emerald-400 font-mono tabular-nums">
                  {activeCall.status === 'reconnecting'
                    ? 'Reconnecting...'
                    : activeCall.status === 'ringing'
                      ? 'Ringing...'
                      : formatDuration(elapsed)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              title="Expand call"
              aria-label="Expand call"
              className="p-1.5 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-zinc-300 hover:text-white active:opacity-90 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              className={`p-2 rounded-md border active:opacity-90 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                isMuted
                  ? 'bg-white text-black border-white'
                  : 'bg-[var(--bg-base)] text-zinc-200 border-white/[0.08]'
              }`}
            >
              {isMuted ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={endCall}
              aria-label="End call"
              className="p-2 rounded-md bg-[var(--danger)] text-white hover:bg-[var(--danger-hover)] active:opacity-90 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <PhoneOff className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </m.div>
      </>
    )
  }

  return (
    <m.div
      role="dialog"
      aria-modal="true"
      aria-label={`Call with ${activeCall.peer?.username || 'peer'}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14 }}
      className="fixed inset-0 z-50 bg-[var(--bg-base)]/95 flex flex-col justify-between p-6"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">
            {activeCall.peer?.username}
          </h2>
          <p className="text-xs text-zinc-400 font-mono tabular-nums">
            {activeCall.status === 'ringing' ? 'Ringing...' : formatDuration(elapsed)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsMinimized(true)}
          title="Minimize to PiP"
          aria-label="Minimize call to picture-in-picture"
          className="px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-zinc-300 hover:text-white active:opacity-90 flex items-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Minimize</span>
        </button>
      </div>

      {/* Main Stage */}
      <div className="flex-1 flex items-center justify-center relative my-4 overflow-hidden rounded-xl bg-[var(--bg-canvas)] border border-white/[0.08]">
        {isVideo ? (
          <>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-contain bg-black"
            />
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="absolute bottom-4 right-4 w-44 aspect-video rounded-xl object-cover border border-white/15 bg-[#111115] shadow-2xl"
            />
          </>
        ) : (
          <div className="flex flex-col items-center gap-5">
            <div className="relative h-28 w-28 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full border border-white/25 call-sonar-ring" />
              <span className="absolute inset-0 rounded-full border border-white/15 call-sonar-ring-delay" />
              <div className="relative h-24 w-24 rounded-full bg-[#141418] border border-white/20 text-white text-2xl font-bold uppercase flex items-center justify-center shadow-2xl">
                {activeCall.peer?.username?.slice(0, 2) || '?'}
              </div>
            </div>
            <p className="text-sm text-zinc-400">
              {activeCall.status === 'ringing' ? 'Calling...' : 'Voice Call Connected'}
            </p>
          </div>
        )}
      </div>

      {/* Floating Glassmorphic Controls Pill */}
      <div className="flex items-center justify-center pb-[env(safe-area-inset-bottom)]">
        <div className="inline-flex items-center gap-3 md:gap-2.5 px-4 py-3 md:py-2.5 rounded-full md:rounded-lg bg-[var(--bg-surface)] border border-white/[0.06] shadow-xl">
        <button
          type="button"
          onClick={toggleMute}
          title={isMuted ? 'Unmute' : 'Mute'}
          aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          className={`h-14 w-14 md:h-11 md:w-11 rounded-full md:rounded-lg border flex items-center justify-center transition-colors duration-150 active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            isMuted
              ? 'bg-white text-black border-white'
              : 'bg-[var(--bg-base)] text-zinc-200 border-white/[0.08] hover:bg-zinc-800'
          }`}
        >
          {isMuted ? <MicOff className="h-5 w-5 md:h-4.5 md:w-4.5" aria-hidden="true" /> : <Mic className="h-5 w-5 md:h-4.5 md:w-4.5" aria-hidden="true" />}
        </button>

        {activeCall.callType === 'video' && (
          <button
            type="button"
            onClick={toggleCamera}
            title={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
            aria-label={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
            className={`h-14 w-14 md:h-11 md:w-11 rounded-full md:rounded-lg border flex items-center justify-center transition-colors duration-150 active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
              isCameraOff
                ? 'bg-white text-black border-white'
                : 'bg-[var(--bg-base)] text-zinc-200 border-white/[0.08] hover:bg-zinc-800'
            }`}
          >
            {isCameraOff ? <VideoOff className="h-5 w-5 md:h-4.5 md:w-4.5" aria-hidden="true" /> : <Video className="h-5 w-5 md:h-4.5 md:w-4.5" aria-hidden="true" />}
          </button>
        )}

        <button
          type="button"
          onClick={toggleScreenShare}
          title={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
          aria-label={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
          className={`hidden md:flex h-11 w-11 rounded-lg border items-center justify-center transition-colors duration-150 active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            isScreenSharing
              ? 'bg-white text-black border-white'
              : 'bg-[var(--bg-base)] text-zinc-200 border-white/[0.08] hover:bg-zinc-800'
          }`}
        >
          <MonitorUp className="h-4.5 w-4.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={endCall}
          title="End call"
          aria-label="End call"
          className="h-14 w-14 md:h-11 md:w-auto md:px-5 rounded-full md:rounded-lg bg-[var(--danger-hover)] hover:bg-[var(--danger)] active:opacity-90 text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <PhoneOff className="h-5 w-5 md:h-4 md:w-4" aria-hidden="true" />
          <span className="hidden md:inline">End</span>
        </button>
        </div>
      </div>
    </m.div>
  )
}
