import { Crown, X } from 'lucide-react'
import { getFrameMeta } from '../lib/cosmetics'

export default function MemberList({
  members = [], // [{ id, username, avatar, status_emoji, status_text, bio, banner_color, role, role_color }]
  onlineUserIds,
  onSelectMember,
  isOpen = true,
  onClose,
}) {
  if (!isOpen) return null

  const admins = []
  const online = []
  const offline = []

  for (const m of members) {
    const isOnline = onlineUserIds.has(m.id)
    if (m.role === 'owner' || m.role === 'admin') {
      admins.push({ ...m, isOnline })
    } else if (isOnline) {
      online.push({ ...m, isOnline: true })
    } else {
      offline.push({ ...m, isOnline: false })
    }
  }

  const renderSection = (title, list) => {
    if (list.length === 0) return null
    return (
      <div className="mb-4">
        <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 tabular-nums">
          {title} — {list.length}
        </p>
        <ul className="space-y-0.5 px-2">
          {list.map((m) => {
            const statusLine = m.status_text
              ? `${m.status_emoji || ''} ${m.status_text}`.trim()
              : null

            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={(e) => onSelectMember?.(m, e.currentTarget)}
                  className={`w-full px-2 py-1.5 rounded-md flex items-center gap-2.5 text-left hover:bg-[var(--bg-row-hover)] transition-colors ${
                    !m.isOnline && m.role !== 'owner' && m.role !== 'admin'
                      ? 'opacity-45 hover:opacity-90'
                      : ''
                  }`}
                >
                  <div
                    className="relative h-8 w-8 rounded-full bg-[#18181d] border border-white/10 text-zinc-200 flex items-center justify-center text-[11px] font-bold uppercase shrink-0"
                    style={getFrameMeta(m.equipped_frame)?.ringStyle || undefined}
                  >
                    {m.avatar ? (
                      <img
                        src={m.avatar}
                        alt={m.username}
                        className="h-full w-full rounded-full object-cover"
                      />
                    ) : (
                      m.username?.slice(0, 2) || '?'
                    )}
                    <span
                      className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--bg-sidebar)] ${
                        m.isOnline ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]'
                      }`}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span
                        className="text-xs font-medium truncate"
                        style={{ color: m.role_color || '#f4f4f5' }}
                      >
                        {m.username}
                      </span>
                      {(m.role === 'owner' || m.role === 'admin') && (
                        <Crown className="h-3 w-3 text-amber-400 shrink-0" />
                      )}
                    </div>
                    {statusLine && (
                      <p className="text-[10px] text-zinc-400 truncate">{statusLine}</p>
                    )}
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  const content = (
    <>
      {renderSection('Owner / Admin', admins)}
      {renderSection('Online', online)}
      {renderSection('Offline', offline)}
    </>
  )

  return (
    <>
      {/* Desktop right sidebar */}
      <aside className="hidden lg:flex w-[240px] shrink-0 h-full bg-[var(--bg-sidebar)] border-l border-[var(--border-hairline)] flex-col overflow-y-auto py-4">
        {content}
      </aside>

      {/* Mobile / Tablet right slide-over drawer */}
      <div className="lg:hidden fixed inset-0 z-50 flex justify-end">
        <div className="fixed inset-0 bg-black/60" onClick={onClose} />
        <aside className="relative z-10 w-[85%] max-w-[300px] h-full bg-[var(--bg-sidebar)] border-l border-[var(--border-hairline)] flex flex-col overflow-y-auto py-3 shadow-2xl">
          <div className="px-3 pb-2.5 mb-2 border-b border-white/[0.06] flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Members — {members.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-bright)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {content}
        </aside>
      </div>
    </>
  )
}
