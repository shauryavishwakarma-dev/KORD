import { useEffect, useState } from 'react'
import { m } from 'framer-motion'
import { X, Hash, Lock, Volume2, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import MotionModal from './MotionModal'
import { useToast } from '../context/ToastContext'

export default function CreateChannelModal({
  isOpen,
  onClose,
  communityId,
  currentUserId,
  initialChannelType = 'text', // 'text' | 'voice'
  onChannelCreated,
}) {
  const { toast } = useToast()
  const [channelType, setChannelType] = useState(initialChannelType)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isPrivate, setIsPrivate] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setChannelType(initialChannelType)
    }
  }, [isOpen, initialChannelType])

  const resetAndClose = () => {
    setName('')
    setDescription('')
    setIsPrivate(false)
    setError('')
    onClose()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const normalized =
      channelType === 'voice'
        ? name.trim()
        : name.trim().toLowerCase().replace(/\s+/g, '-')
    if (!normalized) return

    setError('')
    setSubmitting(true)
    try {
      const { data: chan, error: chanErr } = await supabase
        .from('conversations')
        .insert({
          type: 'channel',
          channel_type: channelType,
          category: channelType === 'voice' ? 'VOICE CHANNELS' : 'TEXT CHANNELS',
          community_id: communityId,
          name: normalized,
          description: description.trim() || null,
          is_private: isPrivate,
          created_by: currentUserId,
        })
        .select('id, type, community_id, name, description, is_private, created_by, created_at, channel_type, category, slowmode_seconds, disappearing_seconds')
        .single()

      if (chanErr) throw chanErr

      await supabase.from('conversation_members').insert({
        conversation_id: chan.id,
        user_id: currentUserId,
        role: 'admin',
      })

      toast.success(
        channelType === 'voice' ? `Voice channel ${chan.name} created` : `#${chan.name} created`
      )
      if (onChannelCreated) await onChannelCreated(chan)
      resetAndClose()
    } catch (err) {
      setError(err?.message || 'Could not create channel.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <MotionModal isOpen={isOpen} onClose={resetAndClose} maxWidth="max-w-md">
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">Create Channel</h2>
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
        {/* Channel Type Selector */}
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: 'text', label: 'Text Channel', icon: Hash },
            { id: 'voice', label: 'Voice Channel', icon: Volume2 },
          ].map((item) => {
            const Icon = item.icon
            const active = channelType === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setChannelType(item.id)}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                  active
                    ? 'bg-white/10 border-white/30 text-white'
                    : 'bg-[#0c0c0f] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="text-xs font-medium">{item.label}</span>
              </button>
            )
          })}
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">
            Channel Name
          </label>
          <div className="relative">
            {channelType === 'voice' ? (
              <Volume2 className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            ) : isPrivate ? (
              <Lock className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            ) : (
              <Hash className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            )}
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={channelType === 'voice' ? 'Lounge' : 'announcements'}
              autoFocus
              className="w-full pl-10 pr-3.5 py-2.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">
            Topic (optional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Channel topic or description"
            className="w-full px-3.5 py-2.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
          />
        </div>

        <label className="flex items-center justify-between p-3 rounded-xl bg-[#0c0c0f] border border-white/[0.08] cursor-pointer">
          <div>
            <p className="text-xs font-medium text-white">Private Channel</p>
            <p className="text-[11px] text-zinc-500">Only invited members can view</p>
          </div>
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(e) => setIsPrivate(e.target.checked)}
            className="h-4 w-4 accent-white"
          />
        </label>

        <button
          type="submit"
          disabled={submitting || !name.trim()}
          className="w-full py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white font-medium text-sm rounded-md disabled:opacity-50 flex items-center justify-center gap-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Create {channelType === 'voice' ? 'Voice' : 'Text'} Channel</span>
        </button>
      </form>
    </MotionModal>
  )
}
