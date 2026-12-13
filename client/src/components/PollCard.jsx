import { motion } from 'framer-motion'
import { BarChart3, Check } from 'lucide-react'

export default function PollCard({
  poll,
  votes = [],
  currentUserId,
  creatorName,
  onToggleVote,
}) {
  const options = Array.isArray(poll.options) ? poll.options : []
  const totalVotes = votes.length

  return (
    <div className="mx-4 my-2 p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] max-w-md space-y-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            <BarChart3 className="h-3 w-3" />
            <span>Poll by {creatorName || 'Member'}</span>
          </div>
          <h4 className="text-sm font-semibold text-white mt-1">{poll.question}</h4>
        </div>
        <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">
          {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
        </span>
      </div>

      <div className="space-y-1.5">
        {options.map((opt) => {
          const optVotes = votes.filter((v) => v.option_id === opt.id)
          const pct = totalVotes > 0 ? Math.round((optVotes.length / totalVotes) * 100) : 0
          const votedByMe = optVotes.some((v) => v.user_id === currentUserId)

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onToggleVote(poll, opt.id)}
              className={`relative w-full text-left px-3 py-2 rounded-lg border overflow-hidden transition-colors ${
                votedByMe
                  ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                  : 'border-white/[0.08] bg-[var(--bg-base)] hover:border-white/20'
              }`}
            >
              <motion.div
                initial={false}
                animate={{ width: `${pct}%` }}
                transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                className={`absolute inset-y-0 left-0 ${
                  votedByMe ? 'bg-[var(--accent)]/30' : 'bg-white/[0.06]'
                }`}
              />
              <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 text-zinc-100 font-medium truncate">
                  {votedByMe && <Check className="h-3.5 w-3.5 text-white shrink-0" />}
                  <span className="truncate">{opt.text}</span>
                </span>
                <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                  {pct}% ({optVotes.length})
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {poll.allow_multiple && (
        <p className="text-[10px] text-zinc-500">Multiple selections allowed</p>
      )}
    </div>
  )
}
