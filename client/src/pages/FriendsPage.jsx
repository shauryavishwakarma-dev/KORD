import { useMemo, useState } from 'react'
import {
  Users,
  MessageSquare,
  Phone,
  MoreVertical,
  Search,
  UserPlus,
  Check,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export default function FriendsPage({
  friends = [],
  friendRequests = [],
  onlineUserIds = new Set(),
  activitiesByUserId = {},
  profilesById = {},
  onSelectFriend,
  onStartCall,
  onAcceptRequest,
  onRejectRequest,
  onRefreshRequests,
}) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [tab, setTab] = useState('online') // 'online' | 'all' | 'pending' | 'blocked' | 'add'
  const [filterText, setFilterText] = useState('')
  const [addQuery, setAddQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)

  const pendingIncoming = useMemo(
    () => friendRequests.filter((r) => r.status === 'pending' && r.receiver_id === user?.id),
    [friendRequests, user?.id]
  )

  const onlineFriends = useMemo(
    () => friends.filter((f) => onlineUserIds.has(f.id)),
    [friends, onlineUserIds]
  )

  const displayedFriends = useMemo(() => {
    const base = tab === 'online' ? onlineFriends : tab === 'all' ? friends : []
    const q = filterText.trim().toLowerCase()
    if (!q) return base
    return base.filter((f) => f.username?.toLowerCase().includes(q))
  }, [tab, onlineFriends, friends, filterText])

  const handleSearchUsers = async (e) => {
    e.preventDefault()
    const q = addQuery.trim()
    if (!q) return
    setSearching(true)
    try {
      const { data, error } = await supabase
        .from('public_profiles')
        .select('id, username, avatar, status_text')
        .ilike('username', `%${q}%`)
        .neq('id', user?.id)
        .limit(12)
      if (error) throw error
      setSearchResults(data || [])
    } catch (err) {
      toast.error(err?.message || 'Search failed')
    } finally {
      setSearching(false)
    }
  }

  const handleSendFriendRequest = async (targetUser) => {
    if (!user?.id) return
    try {
      const { error } = await supabase.from('friend_requests').insert({
        sender_id: user.id,
        receiver_id: targetUser.id,
        status: 'pending',
      })
      if (error) throw error
      await onRefreshRequests?.()
      toast.success(`Friend request sent to ${targetUser.username}`)
    } catch (err) {
      toast.error(err?.message || 'Could not send request')
    }
  }

  return (
    <main id="main-content" className="flex-1 h-full bg-[var(--bg-canvas)] flex min-w-0 overflow-hidden">
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Friends Bar */}
        <header className="h-12 px-4 border-b border-white/[0.06] bg-[var(--bg-canvas)] flex items-center gap-3 overflow-x-auto shrink-0">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-bright)] shrink-0">
            <Users className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <span>Friends</span>
          </div>
          <div className="h-5 w-px bg-white/10 shrink-0" />
          {[
            { id: 'online', label: 'Online' },
            { id: 'all', label: 'All' },
            { id: 'pending', label: 'Pending', badge: pendingIncoming.length },
            { id: 'blocked', label: 'Blocked' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-2.5 py-1 rounded-[4px] text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                tab === t.id
                  ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-bright)]'
              }`}
            >
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[var(--danger)] text-white text-[10px] font-bold">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setTab('add')}
            className={`px-2.5 py-1 rounded-[4px] text-xs font-semibold shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
              tab === 'add'
                ? 'bg-[var(--success)]/20 text-[var(--success)]'
                : 'bg-[var(--success)] text-white'
            }`}
          >
            Add Friend
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'add' ? (
            <div className="max-w-2xl space-y-4">
              <div>
                <h2 className="text-base font-bold text-[var(--text-bright)]">Add Friend</h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  You can add friends with their Kord username.
                </p>
              </div>
              <form onSubmit={handleSearchUsers} className="flex gap-2">
                <input
                  type="text"
                  value={addQuery}
                  onChange={(e) => setAddQuery(e.target.value)}
                  placeholder="Enter a username..."
                  className="flex-1 px-3.5 py-2.5 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={searching || !addQuery.trim()}
                  className="px-4 py-2.5 rounded-[6px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {searching ? 'Searching...' : 'Search'}
                </button>
              </form>
              <div className="space-y-2">
                {searchResults.map((u) => (
                  <div
                    key={u.id}
                    className="p-3 rounded-[6px] bg-[var(--bg-surface)] border border-white/[0.06] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center text-xs font-bold uppercase overflow-hidden shrink-0">
                        {u.avatar ? <img src={u.avatar} alt="" className="h-full w-full object-cover" /> : u.username?.slice(0, 2)}
                      </div>
                      <span className="text-sm font-semibold text-[var(--text-bright)] truncate">{u.username}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSendFriendRequest(u)}
                      className="px-3 py-1.5 rounded-[4px] bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Send Request</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'pending' ? (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Pending — {pendingIncoming.length}
              </p>
              {pendingIncoming.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)] py-8 text-center">No pending friend requests.</p>
              ) : (
                pendingIncoming.map((req) => {
                  const sender = profilesById[req.sender_id]
                  return (
                    <div
                      key={req.id}
                      className="p-3 rounded-[6px] bg-[var(--bg-surface)] border border-white/[0.06] flex items-center justify-between gap-3"
                    >
                      <span className="text-sm font-semibold text-[var(--text-bright)]">
                        {sender?.username || 'User'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onAcceptRequest?.(req)}
                          aria-label="Accept friend request"
                          className="p-2 rounded-full bg-[var(--bg-base)] text-[var(--success)] hover:bg-[var(--success)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRejectRequest?.(req)}
                          aria-label="Decline friend request"
                          className="p-2 rounded-full bg-[var(--bg-base)] text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          ) : tab === 'blocked' ? (
            <p className="text-sm text-[var(--text-muted)] py-12 text-center">No blocked users.</p>
          ) : (
            <div className="space-y-4">
              <div className="relative">
                <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Search friends"
                  className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                />
              </div>

              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {tab === 'online' ? 'Online' : 'All Friends'} — {displayedFriends.length}
              </p>

              <div className="divide-y divide-white/[0.06]">
                {displayedFriends.map((f) => {
                  const isOnline = onlineUserIds.has(f.id)
                  return (
                    <div
                      key={f.id}
                      className="py-2.5 px-2 rounded-[6px] hover:bg-[var(--bg-row-hover)] flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectFriend?.(f)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded"
                      >
                        <div className="relative h-9 w-9 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center text-xs font-bold uppercase shrink-0">
                          {f.avatar ? (
                            <img src={f.avatar} alt={f.username} className="h-full w-full rounded-full object-cover" />
                          ) : (
                            f.username?.slice(0, 2)
                          )}
                          <span
                            className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--bg-canvas)] ${
                              isOnline ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-bright)] truncate">{f.username}</p>
                          <p className="text-xs text-[var(--text-muted)] truncate">
                            {activitiesByUserId[f.id]?.name ? (
                              <span className="text-[var(--success)] font-medium">
                                Playing {activitiesByUserId[f.id].name}
                              </span>
                            ) : (
                              f.status_text || (isOnline ? 'Online' : 'Offline')
                            )}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectFriend?.(f)}
                          aria-label={`Message ${f.username}`}
                          className="p-2 rounded-full bg-[var(--bg-base)] text-[var(--text-normal)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <MessageSquare className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartCall?.(f, 'voice')}
                          aria-label={`Call ${f.username}`}
                          className="p-2 rounded-full bg-[var(--bg-base)] text-[var(--text-normal)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <Phone className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectFriend?.(f)}
                          aria-label={`More actions for ${f.username}`}
                          className="p-2 rounded-full bg-[var(--bg-base)] text-[var(--text-normal)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <MoreVertical className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Active Now Panel */}
      <aside className="hidden lg:flex w-80 shrink-0 border-l border-white/[0.06] bg-[var(--bg-surface)] p-5 flex-col gap-4 overflow-y-auto">
        <h2 className="text-base font-bold text-[var(--text-bright)]">Active Now</h2>
        {onlineFriends.length === 0 ? (
          <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] text-center space-y-1">
            <p className="text-xs font-semibold text-[var(--text-bright)]">It&apos;s quiet for now...</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              When a friend comes online or starts a huddle, they&apos;ll appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {onlineFriends.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelectFriend?.(f)}
                className="w-full p-3 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] hover:border-white/15 flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <div className="h-9 w-9 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center text-xs font-bold uppercase shrink-0">
                  {f.avatar ? <img src={f.avatar} alt="" className="h-full w-full rounded-full object-cover" /> : f.username?.slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--text-bright)] truncate">{f.username}</p>
                  <p className="text-[11px] text-[var(--success)] truncate">
                    {activitiesByUserId[f.id]?.name ? `Playing ${activitiesByUserId[f.id].name}` : 'Online on Kord'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </aside>
    </main>
  )
}
