import { useState } from 'react'
import { m } from 'framer-motion'
import { X, Check, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import MotionModal from './MotionModal'
import { useToast } from '../context/ToastContext'

export default function CreateGroupModal({
  isOpen,
  onClose,
  currentUserId,
  friends,
  onGroupCreated,
}) {
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const toggleFriend = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const resetAndClose = () => {
    setName('')
    setSelectedIds([])
    setError('')
    onClose()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return

    setError('')
    setSubmitting(true)
    try {
      const { data: conv, error: convErr } = await supabase
        .from('conversations')
        .insert({
          type: 'group',
          community_id: null,
          name: trimmed,
          is_private: true,
          created_by: currentUserId,
        })
        .select('id, type, community_id, name, description, is_private, created_by, created_at, channel_type, category, slowmode_seconds, disappearing_seconds')
        .single()

      if (convErr) throw convErr

      const members = [
        { conversation_id: conv.id, user_id: currentUserId, role: 'admin' },
        ...selectedIds.map((uid) => ({
          conversation_id: conv.id,
          user_id: uid,
          role: 'member',
        })),
      ]

      const { error: memErr } = await supabase
        .from('conversation_members')
        .insert(members)

      if (memErr) throw memErr

      toast.success(`Group "${conv.name}" created`)
      if (onGroupCreated) await onGroupCreated(conv)
      resetAndClose()
    } catch (err) {
      setError(err?.message || 'Could not create group.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <MotionModal isOpen={isOpen} onClose={resetAndClose} maxWidth="max-w-md">
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">New Group</h2>
        <button
          type="button"
          onClick={resetAndClose}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-red-950/40 border border-red-900/60 text-red-300 text-xs">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">
            Group Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Weekend Plans"
            autoFocus
            className="w-full px-3.5 py-2.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5 tabular-nums">
            Add Friends ({selectedIds.length} selected)
          </label>
          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
            {friends.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                Add friends first to invite them to a group.
              </p>
            ) : (
              friends.map((friend) => {
                const checked = selectedIds.includes(friend.id)
                return (
                  <button
                    key={friend.id}
                    type="button"
                    onClick={() => toggleFriend(friend.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left transition-colors ${
                      checked
                        ? 'bg-white/[0.08] border-white/20 text-white'
                        : 'bg-[#0c0c0f] border-white/[0.06] text-zinc-300 hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="text-sm truncate">{friend.username}</span>
                    <span
                      className={`h-4 w-4 rounded flex items-center justify-center border ${
                        checked ? 'bg-white text-black border-white' : 'border-zinc-600'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || !name.trim()}
          className="w-full py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white font-medium text-sm rounded-md disabled:opacity-50 flex items-center justify-center gap-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Create Group</span>
        </button>
      </form>
    </MotionModal>
  )
}
