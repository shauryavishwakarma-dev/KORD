import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { MonitorUp, PhoneOff, Signal } from 'lucide-react'
import { useHuddle } from '../context/HuddleContext'

function RemoteHuddleAudio({ stream, isDeafened }) {
  const audioRef = useRef(null)
  useEffect(() => {
    if (audioRef.current && stream) {
      audioRef.current.srcObject = stream
    }
  }, [stream])
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = Boolean(isDeafened)
    }
  }, [isDeafened])
  return <audio ref={audioRef} autoPlay playsInline muted={isDeafened} />
}

export default function HuddleBar() {
  const {
    currentHuddle,
    participants,
    remoteStreams,
    isDeafened,
    isScreenSharing,
    leaveHuddle,
    toggleHuddleScreenShare,
  } = useHuddle()

  if (!currentHuddle) return null

  const { conversation } = currentHuddle

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="px-3 py-2.5 border-t border-[var(--border-hairline)] bg-[#141519]/90 space-y-2"
    >
      {Object.entries(remoteStreams).map(([peerId, stream]) => (
        <RemoteHuddleAudio key={peerId} stream={stream} isDeafened={isDeafened} />
      ))}

      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <Signal className="h-3.5 w-3.5 shrink-0" />
            <span className="text-[11px] font-semibold">Voice Connected</span>
          </div>
          <p className="text-[11px] text-zinc-400 truncate mt-0.5">
            {conversation.name} · {participants.length} live
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={toggleHuddleScreenShare}
            title={isScreenSharing ? 'Stop screen share' : 'Share screen'}
            className={`p-1.5 rounded-lg border transition-colors ${
              isScreenSharing
                ? 'bg-white text-black border-white'
                : 'bg-[var(--bg-base)] text-zinc-300 border-white/[0.08] hover:text-white'
            }`}
          >
            <MonitorUp className="h-3.5 w-3.5" />
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={leaveHuddle}
            title="Disconnect from voice"
            className="p-1.5 rounded-lg bg-red-600/90 hover:bg-red-500 text-white transition-colors"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </motion.button>
        </div>
      </div>
    </motion.div>
  )
}
