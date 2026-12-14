import { useEffect, useState } from 'react'
import { Search, X, User, Users, Hash, MessageSquare, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import MotionModal from './MotionModal'

const FILTER_CHIPS = ['from:@', 'has:file', 'has:link', 'in:#']

export default function SearchModal({
  isOpen,
  onClose,
  currentUserId,
  friends,
  groups,
  channels,
  profilesById = {},
  onSelectFriend,
  onSelectConversation,
}) {
  const [query, setQuery] = useState('')
  const [messageHits, setMessageHits] = useState([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!isOpen) {
      setQuery('')
      setMessageHits([])
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const trimmed = query.trim()
    if (!trimmed) {
      setMessageHits([])
      setSearching(false)
      return
    }

    // Parse inline power search tokens: from:@user, has:file, has:link, in:#channel
    const fromMatch = trimmed.match(/from:@([a-zA-Z0-9_.-]+)/i)
    const inMatch = trimmed.match(/in:#([a-zA-Z0-9_-]+)/i)
    const hasFile = /\bhas:file\b/i.test(trimmed)
    const hasLink = /\bhas:link\b/i.test(trimmed)

    const cleanQuery = trimmed
      .replace(/from:@[a-zA-Z0-9_.-]+/gi, '')
      .replace(/in:#[a-zA-Z0-9_-]+/gi, '')
      .replace(/\bhas:(file|link)\b/gi, '')
      .trim()

    const searchTerm = cleanQuery || (hasLink ? 'http' : '')

    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        let rows = []
        if (searchTerm) {
          const { data, error } = await supabase.rpc('search_user_messages', {
            search_query: searchTerm,
          })
          if (!error && data) rows = data
        } else if (hasFile) {
          const [dmRes, chRes] = await Promise.all([
            supabase
              .from('messages')
              .select('id, sender_id, receiver_id, text, attachment_url, created_at')
              .not('attachment_url', 'is', null)
              .order('created_at', { ascending: false })
              .limit(15),
            supabase
              .from('channel_messages')
              .select('id, conversation_id, sender_id, text, attachment_url, created_at')
              .not('attachment_url', 'is', null)
              .order('created_at', { ascending: false })
              .limit(15),
          ])
          rows = [
            ...(dmRes.data || []).map((r) => ({ source: 'dm', ...r })),
            ...(chRes.data || []).map((r) => ({ source: 'channel', ...r })),
          ]
        }

        let hits = rows.map((row) => ({
          kind: row.source === 'dm' ? 'dm' : 'channel',
          targetId:
            row.source === 'dm'
              ? row.sender_id === currentUserId
                ? row.receiver_id
                : row.sender_id
              : row.conversation_id,
          ...row,
        }))

        if (fromMatch) {
          const targetUsername = fromMatch[1].toLowerCase()
          hits = hits.filter((h) =>
            profilesById[h.sender_id]?.username?.toLowerCase().includes(targetUsername)
          )
        }
        if (inMatch) {
          const targetChan = inMatch[1].toLowerCase()
          const matchingIds = new Set(
            channels
              .filter((c) => c.name?.toLowerCase().includes(targetChan))
              .map((c) => c.id)
          )
          hits = hits.filter((h) => h.kind === 'channel' && matchingIds.has(h.targetId))
        }
        if (hasLink) {
          hits = hits.filter((h) => /https?:\/\//i.test(h.text || ''))
        }

        setMessageHits(hits)
      } catch {
        setMessageHits([])
      } finally {
        setSearching(false)
      }
    }, 220)

    return () => clearTimeout(timer)
  }, [query, isOpen, currentUserId, channels, profilesById])

  const q = query.trim().toLowerCase()
  const matchedFriends = q
    ? friends.filter((f) => f.username?.toLowerCase().includes(q))
    : friends.slice(0, 4)
  const matchedGroups = q
    ? groups.filter((g) => g.name?.toLowerCase().includes(q))
    : groups.slice(0, 4)
  const matchedChannels = q
    ? channels.filter((c) => c.channel_type !== 'voice' && c.name?.toLowerCase().includes(q))
    : channels.filter((c) => c.channel_type !== 'voice').slice(0, 4)

  const allConversations = [...groups, ...channels]

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-xl" align="top">
      <div className="px-4 py-3 border-b border-white/[0.08] flex items-center gap-3">
        <Search className="h-4 w-4 text-zinc-500 shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search messages, people, groups, channels..."
          autoFocus
          className="flex-1 bg-transparent text-sm text-white placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
        />
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-zinc-500 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Filter Chips */}
      <div className="px-4 py-2 border-b border-white/[0.06] flex items-center gap-1.5 overflow-x-auto">
        <span className="text-[10px] text-zinc-500 mr-1">Filters:</span>
        {FILTER_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() =>
              setQuery((prev) => (prev ? `${prev.trimEnd()} ${chip}` : chip))
            }
            className="px-2 py-0.5 rounded-md bg-[var(--bg-base)] border border-white/[0.08] hover:border-white/25 text-[11px] font-mono text-zinc-300 hover:text-white transition-colors shrink-0"
          >
            {chip}
          </button>
        ))}
      </div>

      <div className="max-h-[400px] overflow-y-auto p-3 space-y-4">
        {matchedFriends.length > 0 && (
          <div>
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              People
            </p>
            {matchedFriends.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  onSelectFriend(f)
                  onClose()
                }}
                className="w-full px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-center gap-2.5 text-left text-sm text-zinc-200 transition-colors"
              >
                <User className="h-4 w-4 text-zinc-500" />
                <span>{f.username}</span>
              </button>
            ))}
          </div>
        )}

        {matchedGroups.length > 0 && (
          <div>
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Groups
            </p>
            {matchedGroups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  onSelectConversation(g)
                  onClose()
                }}
                className="w-full px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-center gap-2.5 text-left text-sm text-zinc-200 transition-colors"
              >
                <Users className="h-4 w-4 text-zinc-500" />
                <span>{g.name}</span>
              </button>
            ))}
          </div>
        )}

        {matchedChannels.length > 0 && (
          <div>
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Channels
            </p>
            {matchedChannels.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onSelectConversation(c)
                  onClose()
                }}
                className="w-full px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-center gap-2.5 text-left text-sm text-zinc-200 transition-colors"
              >
                <Hash className="h-4 w-4 text-zinc-500" />
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        )}

        {q && (
          <div>
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Messages
            </p>
            {searching ? (
              <div className="py-4 flex items-center justify-center gap-2 text-xs text-zinc-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Searching messages...</span>
              </div>
            ) : messageHits.length === 0 ? (
              <p className="px-3 py-2 text-xs text-zinc-500">No matching messages.</p>
            ) : (
              messageHits.map((hit) => {
                const friendTarget =
                  hit.kind === 'dm'
                    ? friends.find((f) => f.id === hit.targetId)
                    : null
                const convTarget =
                  hit.kind === 'channel'
                    ? allConversations.find((c) => c.id === hit.targetId)
                    : null

                return (
                  <button
                    key={`${hit.kind}-${hit.id}`}
                    type="button"
                    onClick={() => {
                      if (friendTarget) onSelectFriend(friendTarget)
                      else if (convTarget) onSelectConversation(convTarget)
                      onClose()
                    }}
                    className="w-full px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-start gap-2.5 text-left transition-colors"
                  >
                    <MessageSquare className="h-4 w-4 text-zinc-500 mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-zinc-300 truncate">
                        {friendTarget
                          ? `DM with ${friendTarget.username}`
                          : convTarget
                          ? `${convTarget.type === 'channel' ? '#' : ''}${convTarget.name}`
                          : 'Conversation'}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">
                        {hit.text || hit.attachment_url || 'Attachment'}
                      </p>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        )}
      </div>
    </MotionModal>
  )
}
