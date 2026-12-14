import { useEffect, useState } from 'react'
import { m } from 'framer-motion'
import { X, Search, UserPlus, UserMinus, Check, XCircle, Clock, Users, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import MotionModal from './MotionModal'
import { useToast } from '../context/ToastContext'
import { brand } from '../config/brand'

export default function AddFriendModal({
  isOpen,
  onClose,
  currentUserId,
  friends = [],
  friendRequests,
  incomingPendingRequests,
  onRequestsChanged,
  onRemoveFriend,
}) {
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState('find') // 'find' | 'requests'
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    if (!isOpen || activeTab !== 'find') return

    const trimmed = query.trim()
    if (!trimmed) {
      setResults([])
      setSearching(false)
      return
    }

    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        const escaped = trimmed.replace(/[%_]/g, '\\$&')
        const { data, error } = await supabase
          .from('public_profiles')
          .select('id, username, avatar')
          .neq('id', currentUserId)
          .ilike('username', `%${escaped}%`)
          .limit(20)

        if (error) throw error
        setResults(data || [])
      } catch (err) {
        setActionError(err?.message || 'Search failed.')
      } finally {
        setSearching(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [query, isOpen, activeTab, currentUserId])

  const getRelationState = (targetId) => {
    const relevant = friendRequests.filter(
      (req) =>
        (req.sender_id === currentUserId && req.receiver_id === targetId) ||
        (req.sender_id === targetId && req.receiver_id === currentUserId)
    )

    if (relevant.some((r) => r.status === 'accepted')) return 'friends'
    if (relevant.some((r) => r.sender_id === currentUserId && r.status === 'pending')) {
      return 'pending_outgoing'
    }
    if (relevant.some((r) => r.sender_id === targetId && r.status === 'pending')) {
      return 'pending_incoming'
    }
    return 'none'
  }

  const notifyPeer = async (targetUserId) => {
    try {
      const ch = supabase.channel(`user-notify:${targetUserId}`, {
        config: { broadcast: { ack: true, self: false } },
      })
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 2000)
        ch.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            clearTimeout(timer)
            resolve()
          }
        })
      })
      await ch.send({
        type: 'broadcast',
        event: 'friend_request_changed',
        payload: { from: currentUserId },
      })
      supabase.removeChannel(ch)
    } catch {
      // Ignore broadcast errors; postgres_changes fallback still delivers
    }
  }

  const handleSendRequest = async (receiverId) => {
    setActionError('')
    setBusyId(receiverId)
    try {
      const { error } = await supabase.from('friend_requests').insert({
        sender_id: currentUserId,
        receiver_id: receiverId,
        status: 'pending',
      })
      if (error) throw error
      notifyPeer(receiverId)
      toast.success('Friend request sent')
      if (onRequestsChanged) await onRequestsChanged()
    } catch (err) {
      setActionError(err?.message || 'Could not send friend request.')
      toast.error('Could not send request')
    } finally {
      setBusyId(null)
    }
  }

  const handleRespondRequest = async (requestId, status) => {
    setActionError('')
    setBusyId(requestId)
    try {
      const req = friendRequests.find((r) => r.id === requestId)
      const { error } = await supabase
        .from('friend_requests')
        .update({ status })
        .eq('id', requestId)
      if (error) throw error
      const peerId = req?.sender_id === currentUserId ? req?.receiver_id : req?.sender_id
      if (peerId) notifyPeer(peerId)
      toast.success(status === 'accepted' ? 'Friend request accepted' : 'Request declined')
      if (onRequestsChanged) await onRequestsChanged()
    } catch (err) {
      setActionError(err?.message || `Could not ${status} request.`)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-lg">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">Connections</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs with layoutId */}
      <div className="px-5 pt-4">
        <div className="grid grid-cols-3 gap-1 p-1 bg-[var(--bg-base)] border border-white/[0.06] rounded-[4px]">
          {[
            { id: 'find', label: 'Find People', icon: Search },
            { id: 'friends', label: 'Friends', icon: Users, badge: friends.length },
            { id: 'requests', label: 'Requests', icon: UserPlus, badge: incomingPendingRequests.length },
          ].map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-2 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                  active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {active && (
                  <m.span
                    layoutId="friend-modal-tab"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 bg-[var(--accent)] rounded-lg"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-full tabular-nums ${
                        active ? 'bg-black text-white' : 'bg-white text-black'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {actionError && (
        <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-red-950/40 border border-red-900/60 text-red-300 text-xs">
          {actionError}
        </div>
      )}

      {/* Body */}
      <div className="p-5 max-h-[380px] overflow-y-auto">
        {activeTab === 'find' ? (
          <div className="space-y-4">
            <div className="relative">
              <Search className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by username or email..."
                autoFocus
                className="w-full pl-10 pr-4 py-2.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25 transition-colors"
              />
            </div>

            {searching ? (
              <div className="py-10 flex items-center justify-center text-zinc-500 text-sm gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Searching...</span>
              </div>
            ) : !query.trim() ? (
              <p className="py-10 text-center text-xs text-zinc-500">
                Type a username to find people on {brand.name}.
              </p>
            ) : results.length === 0 ? (
              <p className="py-10 text-center text-xs text-zinc-500">
                No users found matching &ldquo;{query.trim()}&rdquo;.
              </p>
            ) : (
              <ul className="space-y-2">
                {results.map((person) => {
                  const relation = getRelationState(person.id)
                  const isBusy = busyId === person.id

                  return (
                    <li
                      key={person.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0c0c0f] border border-white/[0.08]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-full bg-[#18181d] border border-white/10 text-zinc-200 flex items-center justify-center text-xs font-semibold uppercase shrink-0">
                          {person.username?.slice(0, 2) || '?'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">
                            {person.username}
                          </p>
                        </div>
                      </div>

                      {relation === 'friends' && (
                        <button
                          type="button"
                          onClick={() => onRemoveFriend?.(person)}
                          className="px-3 py-1.5 rounded-[3px] bg-[var(--danger-hover)]/15 hover:bg-[var(--danger-hover)] text-[var(--danger)] hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      )}

                      {relation === 'pending_outgoing' && (
                        <span className="px-3 py-1.5 rounded-lg bg-[#141418] border border-white/10 text-zinc-400 text-xs font-medium flex items-center gap-1.5 shrink-0">
                          <Clock className="h-3.5 w-3.5" />
                          <span>Pending</span>
                        </span>
                      )}

                      {relation === 'pending_incoming' && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('requests')}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-200 text-xs font-medium transition-colors shrink-0"
                        >
                          Respond in Requests
                        </button>
                      )}

                      {relation === 'none' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSendRequest(person.id)}
                          className="px-3 py-1.5 rounded-md bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] active:opacity-90 disabled:opacity-50 text-xs font-medium flex items-center gap-1.5 transition-colors duration-150 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isBusy ? 'Sending...' : 'Add Friend'}</span>
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ) : activeTab === 'friends' ? (
          friends.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              No friends yet. Search for people to add them!
            </p>
          ) : (
            <ul className="space-y-2">
              {friends.map((friend) => (
                <li
                  key={friend.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.06]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-[var(--bg-surface)] text-zinc-200 flex items-center justify-center text-xs font-semibold uppercase overflow-hidden shrink-0">
                      {friend.avatar ? (
                        <img
                          src={friend.avatar}
                          alt={friend.username}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        friend.username?.slice(0, 2) || '?'
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {friend.username}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveFriend?.(friend)}
                    className="px-3 py-1.5 rounded-[3px] bg-[var(--danger-hover)]/15 hover:bg-[var(--danger-hover)] text-[var(--danger)] hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : incomingPendingRequests.length === 0 ? (
          <div className="py-12 text-center text-xs text-zinc-500">
            No pending friend requests.
          </div>
        ) : (
          <ul className="space-y-2">
            {incomingPendingRequests.map((req) => {
              const sender = req.sender
              const isBusy = busyId === req.id

              return (
                <li
                  key={req.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0c0c0f] border border-white/[0.08]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-[#18181d] border border-white/10 text-zinc-200 flex items-center justify-center text-xs font-semibold uppercase shrink-0">
                      {sender?.username?.slice(0, 2) || '?'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {sender?.username || 'Unknown user'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRespondRequest(req.id, 'accepted')}
                      className="px-3 py-1.5 rounded-md bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] active:opacity-90 disabled:opacity-50 text-xs font-medium flex items-center gap-1 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRespondRequest(req.id, 'rejected')}
                      className="px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-white/10 text-zinc-300 hover:bg-white/10 active:opacity-90 disabled:opacity-50 text-xs font-medium flex items-center gap-1 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </MotionModal>
  )
}
