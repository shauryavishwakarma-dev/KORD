import { useEffect, useId, useRef, useState } from 'react'
import { Inbox, X, UserPlus, Sparkles, AtSign, MessageSquare } from 'lucide-react'

export default function InboxPopover({
  isOpen,
  onClose,
  pendingRequests = [],
  completedQuests = [],
  unreadConversations = [],
  mentions = [],
  profilesById = {},
  onJumpToConversation,
  onOpenFriends,
  onOpenQuests,
}) {
  const titleId = useId()
  const panelRef = useRef(null)
  const [tab, setTab] = useState('foryou') // 'foryou' | 'unreads' | 'mentions'

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/40 flex justify-end items-start p-4 pt-14"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[8px] bg-[var(--bg-elevated)] border border-white/10 shadow-2xl overflow-hidden"
      >
        <div className="px-4 py-3 bg-[var(--bg-surface)] border-b border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Inbox className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 id={titleId} className="text-sm font-bold text-[var(--text-bright)]">
              Inbox
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inbox"
            className="p-1 rounded text-[var(--text-muted)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 pt-2 bg-[var(--bg-surface)] border-b border-white/[0.06] flex gap-3">
          {[
            { id: 'foryou', label: `For You (${pendingRequests.length + completedQuests.length})` },
            { id: 'unreads', label: `Unreads (${unreadConversations.length})` },
            { id: 'mentions', label: `Mentions (${mentions.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-2 text-xs font-semibold border-b-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                tab === t.id
                  ? 'border-[var(--accent)] text-[var(--text-bright)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-normal)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-2">
          {tab === 'foryou' && (
            <>
              {pendingRequests.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => {
                    onOpenFriends?.()
                    onClose?.()
                  }}
                  className="w-full p-2.5 rounded-[6px] bg-[var(--bg-base)] hover:bg-[var(--bg-row-hover)] flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <UserPlus className="h-4 w-4 text-[var(--success)] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-bright)] truncate">
                      Friend request from {profilesById[req.sender_id]?.username || 'a user'}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">Click to review in Friends Hub</p>
                  </div>
                </button>
              ))}
              {completedQuests.map((uq) => (
                <button
                  key={uq.quest_id}
                  type="button"
                  onClick={() => {
                    onOpenQuests?.()
                    onClose?.()
                  }}
                  className="w-full p-2.5 rounded-[6px] bg-[var(--bg-base)] hover:bg-[var(--bg-row-hover)] flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <Sparkles className="h-4 w-4 text-[var(--warning)] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-bright)] truncate">
                      Quest ready to claim: {uq.quest_id}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">Open Quests to claim reward</p>
                  </div>
                </button>
              ))}
              {pendingRequests.length === 0 && completedQuests.length === 0 && (
                <p className="text-xs text-[var(--text-muted)] text-center py-8">You&apos;re all caught up!</p>
              )}
            </>
          )}

          {tab === 'unreads' && (
            <>
              {unreadConversations.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] text-center py-8">No unread messages.</p>
              ) : (
                unreadConversations.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onJumpToConversation?.(item)
                      onClose?.()
                    }}
                    className="w-full p-2.5 rounded-[6px] bg-[var(--bg-base)] hover:bg-[var(--bg-row-hover)] flex items-center justify-between gap-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-bright)] truncate">
                      <MessageSquare className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                      {item.label}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full bg-[var(--danger)] text-white text-[10px] font-bold">
                      {item.count}
                    </span>
                  </button>
                ))
              )}
            </>
          )}

          {tab === 'mentions' && (
            <>
              {mentions.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] text-center py-8">No recent @mentions.</p>
              ) : (
                mentions.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onJumpToConversation?.(m.target)
                      onClose?.()
                    }}
                    className="w-full p-2.5 rounded-[6px] bg-[var(--bg-base)] hover:bg-[var(--bg-row-hover)] flex items-start gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <AtSign className="h-4 w-4 text-[var(--warning)] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-bright)] truncate">{m.author}</p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">{m.text}</p>
                    </div>
                  </button>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
