import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, m } from 'framer-motion'
import { X, Crown, Send } from 'lucide-react'
import { getBannerStyle, getFrameMeta } from '../lib/cosmetics'

export default function UserProfilePopout({
  member,
  isOnline,
  isSelf,
  onClose,
  onQuickMessage,
}) {
  const [quickText, setQuickText] = useState('')

  useEffect(() => {
    setQuickText('')
    if (!member) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [member, onClose])

  if (!member) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmed = quickText.trim()
    if (!trimmed || !onQuickMessage) return
    await onQuickMessage(member, trimmed)
    setQuickText('')
    onClose?.()
  }

  return createPortal(
    <AnimatePresence>
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[95] bg-black/60 flex items-end md:items-center justify-center p-0 md:p-4"
        onClick={onClose}
      >
        <m.div
          role="dialog"
          aria-modal="true"
          aria-label={`${member.username}'s profile`}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          onClick={(e) => e.stopPropagation()}
          className="w-full md:max-w-[320px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-t-[16px] md:rounded-[8px] overflow-hidden shadow-2xl pb-[env(safe-area-inset-bottom)] md:pb-0"
        >
          {/* Banner */}
          <div
            className="h-20 relative"
            style={getBannerStyle(member.equipped_banner, member.banner_color)}
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/50 text-zinc-300 hover:text-white"
              aria-label="Close profile popout"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Avatar overlapping banner */}
          <div className="px-4 pb-4">
            <div className="relative -mt-9 mb-3 inline-block">
              <div
                className="h-16 w-16 rounded-full bg-[var(--bg-base)] border-4 border-[var(--bg-elevated)] text-[var(--text-bright)] text-lg font-bold uppercase flex items-center justify-center overflow-hidden"
                style={getFrameMeta(member.equipped_frame)?.ringStyle || undefined}
              >
                {member.avatar ? (
                  <img
                    src={member.avatar}
                    alt={member.username}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  member.username?.slice(0, 2) || '?'
                )}
              </div>
              <span
                className={`absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full ring-3 ring-[var(--bg-elevated)] ${
                  isOnline ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]'
                }`}
              />
            </div>

            {/* Identity */}
            <div className="rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] p-3 space-y-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <h3
                    className="text-base font-semibold truncate"
                    style={{ color: member.role_color || '#ffffff' }}
                  >
                    {member.username}
                  </h3>
                  {(member.role === 'owner' || member.role === 'admin') && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-semibold uppercase inline-flex items-center gap-1">
                      <Crown className="h-2.5 w-2.5" />
                      {member.role}
                    </span>
                  )}
                </div>
                {member.status_text && (
                  <p className="text-xs text-zinc-300 mt-1">
                    {member.status_emoji || ''} {member.status_text}
                  </p>
                )}
              </div>

              <div className="h-px bg-white/[0.06]" />

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                  About Me
                </p>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {member.bio || 'No bio set yet.'}
                </p>
              </div>

              {!isSelf && onQuickMessage && (
                <form onSubmit={handleSubmit} className="pt-1">
                  <div className="flex items-center gap-1.5 bg-[var(--surface-input)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-1.5">
                    <input
                      type="text"
                      value={quickText}
                      onChange={(e) => setQuickText(e.target.value)}
                      placeholder={`Message @${member.username}`}
                      className="flex-1 bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
                    />
                    <button
                      type="submit"
                      disabled={!quickText.trim()}
                      className="text-zinc-400 hover:text-white disabled:opacity-30"
                      aria-label="Send quick message"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </m.div>
      </m.div>
    </AnimatePresence>,
    document.body
  )
}
