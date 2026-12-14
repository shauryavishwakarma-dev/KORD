import { useState } from 'react'
import { m } from 'framer-motion'
import { X, Plus, KeyRound, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import MotionModal from './MotionModal'
import { useToast } from '../context/ToastContext'

export default function CommunityModal({
  isOpen,
  onClose,
  currentUserId,
  onCommunityJoined,
}) {
  const { toast } = useToast()
  const [tab, setTab] = useState('create') // 'create' | 'join'
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const resetAndClose = () => {
    setError('')
    setName('')
    setDescription('')
    setInviteCode('')
    onClose()
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return

    setError('')
    setSubmitting(true)
    try {
      const { data: comm, error: commErr } = await supabase
        .from('communities')
        .insert({
          name: trimmed,
          description: description.trim() || null,
          owner_id: currentUserId,
        })
        .select('id, name, description, icon, owner_id, invite_code, created_at')
        .single()

      if (commErr) throw commErr

      const { error: memErr } = await supabase.from('community_members').insert({
        community_id: comm.id,
        user_id: currentUserId,
        role: 'owner',
      })
      if (memErr) throw memErr

      const { data: general, error: chanErr } = await supabase
        .from('conversations')
        .insert({
          type: 'channel',
          community_id: comm.id,
          name: 'general',
          description: 'General community discussion',
          is_private: false,
          created_by: currentUserId,
        })
        .select('id, type, community_id, name, description, is_private, created_by, created_at, channel_type, category, slowmode_seconds, disappearing_seconds')
        .single()

      if (chanErr) throw chanErr

      await supabase.from('conversation_members').insert({
        conversation_id: general.id,
        user_id: currentUserId,
        role: 'admin',
      })

      toast.success(`Created ${comm.name}`)
      if (onCommunityJoined) await onCommunityJoined(comm)
      resetAndClose()
    } catch (err) {
      setError(err?.message || 'Could not create community.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleJoin = async (e) => {
    e.preventDefault()
    const code = inviteCode.trim()
    if (!code) return

    setError('')
    setSubmitting(true)
    try {
      const { data: comm, error: findErr } = await supabase
        .from('communities')
        .select('id, name, description, icon, owner_id, invite_code, created_at')
        .eq('invite_code', code)
        .maybeSingle()

      if (findErr) throw findErr
      if (!comm) {
        setError('Invalid invite code. Please check and try again.')
        setSubmitting(false)
        return
      }

      const { error: joinErr } = await supabase
        .from('community_members')
        .upsert(
          {
            community_id: comm.id,
            user_id: currentUserId,
            role: 'member',
          },
          { onConflict: 'community_id,user_id' }
        )

      if (joinErr) throw joinErr

      toast.success(`Joined ${comm.name}`)
      if (onCommunityJoined) await onCommunityJoined(comm)
      resetAndClose()
    } catch (err) {
      setError(err?.message || 'Could not join community.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <MotionModal isOpen={isOpen} onClose={resetAndClose} maxWidth="max-w-md">
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">Communities</h2>
        <button
          type="button"
          onClick={resetAndClose}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-5 pt-4">
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#0c0c0f] border border-white/[0.08] rounded-xl">
          {[
            { id: 'create', label: 'Create', icon: Plus },
            { id: 'join', label: 'Join via Code', icon: KeyRound },
          ].map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id)
                  setError('')
                }}
                className={`relative py-2 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                  active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {active && (
                  <m.span
                    layoutId="comm-modal-tab"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 bg-[var(--accent)] rounded-lg"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {error && (
        <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-red-950/40 border border-red-900/60 text-red-300 text-xs">
          {error}
        </div>
      )}

      <div className="p-5">
        {tab === 'create' ? (
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Community Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Acme Engineering"
                className="w-full px-3.5 py-2.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Description (optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Team workspace & channels"
                className="w-full px-3.5 py-2.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              className="w-full py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white font-medium text-sm rounded-md disabled:opacity-50 flex items-center justify-center gap-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Create Community</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Invite Code
              </label>
              <input
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="e.g. a1b2c3d4"
                className="w-full px-3.5 py-2.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25 font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !inviteCode.trim()}
              className="w-full py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white font-medium text-sm rounded-md disabled:opacity-50 flex items-center justify-center gap-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Join Community</span>
            </button>
          </form>
        )}
      </div>
    </MotionModal>
  )
}
