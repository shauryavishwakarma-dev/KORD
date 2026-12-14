import { useState } from 'react'
import { X, Forward, User, Users, Hash, Search } from 'lucide-react'
import MotionModal from './MotionModal'

export default function ForwardModal({
  isOpen,
  onClose,
  message,
  friends = [],
  groups = [],
  channels = [],
  onForward,
}) {
  const [query, setQuery] = useState('')
  const [sendingTo, setSendingTo] = useState(null)

  if (!message) return null

  const q = query.trim().toLowerCase()
  const filteredFriends = q
    ? friends.filter((f) => f.username?.toLowerCase().includes(q))
    : friends
  const filteredGroups = q
    ? groups.filter((g) => g.name?.toLowerCase().includes(q))
    : groups
  const filteredChannels = q
    ? channels.filter((c) => c.channel_type !== 'voice' && c.name?.toLowerCase().includes(q))
    : channels.filter((c) => c.channel_type !== 'voice')

  const handleSend = async (target) => {
    setSendingTo(target.id)
    try {
      await onForward(target, message)
      onClose()
    } finally {
      setSendingTo(null)
    }
  }

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Forward className="h-4 w-4 text-zinc-400" />
          <h2 className="text-base font-semibold text-white">Forward Message</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-4 space-y-3">
        <div className="px-3 py-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs text-zinc-400 truncate">
          {message.text || message.attachment_name || 'Attachment'}
        </div>

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, groups, or channels..."
            autoFocus
            className="w-full pl-8.5 pr-3 py-2 bg-[var(--bg-base)] border border-[var(--border-hairline)] rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
          />
        </div>

        <div className="max-h-64 overflow-y-auto space-y-3 pr-1">
          {filteredFriends.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 px-1">
                Direct Messages
              </p>
              {filteredFriends.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  disabled={sendingTo === f.id}
                  onClick={() => handleSend({ kind: 'dm', id: f.id, label: f.username })}
                  className="w-full px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-center justify-between text-xs text-zinc-200"
                >
                  <span className="flex items-center gap-2 truncate">
                    <User className="h-3.5 w-3.5 text-zinc-500" />
                    <span className="truncate">{f.username}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white text-black text-[10px] font-semibold">
                    {sendingTo === f.id ? '...' : 'Send'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {filteredGroups.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 px-1">
                Groups
              </p>
              {filteredGroups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  disabled={sendingTo === g.id}
                  onClick={() => handleSend({ kind: 'conversation', id: g.id, label: g.name })}
                  className="w-full px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-center justify-between text-xs text-zinc-200"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Users className="h-3.5 w-3.5 text-zinc-500" />
                    <span className="truncate">{g.name}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white text-black text-[10px] font-semibold">
                    {sendingTo === g.id ? '...' : 'Send'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {filteredChannels.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 px-1">
                Channels
              </p>
              {filteredChannels.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={sendingTo === c.id}
                  onClick={() => handleSend({ kind: 'conversation', id: c.id, label: `#${c.name}` })}
                  className="w-full px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-center justify-between text-xs text-zinc-200"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Hash className="h-3.5 w-3.5 text-zinc-500" />
                    <span className="truncate">{c.name}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white text-black text-[10px] font-semibold">
                    {sendingTo === c.id ? '...' : 'Send'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </MotionModal>
  )
}
