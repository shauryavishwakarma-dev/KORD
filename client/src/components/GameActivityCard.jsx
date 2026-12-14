import { useEffect, useState } from 'react'
import { Gamepad2, MoreHorizontal } from 'lucide-react'

function formatElapsed(startedAt) {
  const startMs = startedAt ? new Date(startedAt).getTime() : Date.now()
  const totalSec = Math.max(0, Math.floor((Date.now() - startMs) / 1000))
  const hrs = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export default function GameActivityCard({ activity, onClear }) {
  const [elapsed, setElapsed] = useState(() => formatElapsed(activity?.startedAt))

  useEffect(() => {
    if (!activity?.name) return
    setElapsed(formatElapsed(activity.startedAt))
    const timer = setInterval(() => {
      setElapsed(formatElapsed(activity.startedAt))
    }, 1000)
    return () => clearInterval(timer)
  }, [activity?.name, activity?.startedAt])

  if (!activity?.name) return null

  return (
    <div className="p-3 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[var(--text-normal)]">Playing</span>
        {onClear ? (
          <button
            type="button"
            onClick={onClear}
            title="Clear game activity"
            aria-label="Clear game activity"
            className="text-[var(--text-muted)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded"
          >
            <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <MoreHorizontal className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
        )}
      </div>

      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-[8px] bg-[var(--bg-surface)] border border-white/10 flex items-center justify-center shrink-0 text-[var(--warning)] shadow-inner">
          <Gamepad2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-[var(--text-bright)] truncate">{activity.name}</p>
          <p className="text-[11px] text-[var(--text-normal)] truncate">In game</p>
          <p className="text-[11px] font-mono text-[var(--success)] tabular-nums inline-flex items-center gap-1 mt-0.5">
            <Gamepad2 className="h-3 w-3" aria-hidden="true" />
            <span>{elapsed}</span>
          </p>
        </div>
      </div>
    </div>
  )
}
