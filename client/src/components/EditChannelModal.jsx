import { useEffect, useState } from 'react'
import { X, Trash2, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import MotionModal from './MotionModal'
import { useToast } from '../context/ToastContext'

const SLOWMODE_OPTIONS = [
  { label: 'Off', value: 0 },
  { label: '5s', value: 5 },
  { label: '15s', value: 15 },
  { label: '30s', value: 30 },
  { label: '60s', value: 60 },
]

export default function EditChannelModal({
  isOpen,
  onClose,
  channel,
  onUpdated,
  onDeleted,
}) {
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [slowmode, setSlowmode] = useState(0)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (isOpen && channel) {
      setName(channel.name || '')
      setSlowmode(channel.slowmode_seconds || 0)
      setConfirmDelete(false)
    }
  }, [isOpen, channel])

  const handleSave = async (e) => {
    e.preventDefault()
    if (!channel?.id || !name.trim() || saving) return
    setSaving(true)
    const { error } = await supabase
      .from('conversations')
      .update({
        name: name.trim(),
        slowmode_seconds: slowmode,
      })
      .eq('id', channel.id)
    setSaving(false)
    if (error) {
      toast.error(error.message || 'Could not update channel')
    } else {
      toast.success('Channel updated')
      onUpdated?.()
      onClose?.()
    }
  }

  const handleDelete = async () => {
    if (!channel?.id || deleting) return
    setDeleting(true)
    const { error } = await supabase.rpc('delete_channel', {
      p_conversation_id: channel.id,
    })
    setDeleting(false)
    if (error) {
      toast.error(error.message || 'Could not delete channel')
    } else {
      toast.success(`Deleted #${channel.name}`)
      onDeleted?.(channel.id)
      onClose?.()
    }
  }

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-[440px]">
      <form onSubmit={handleSave}>
        <div className="px-4 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-bright)]">
            Edit Channel {channel?.name ? `(${channel.name})` : ''}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-bright)] hover:bg-white/[0.06]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--text-normal)] mb-1.5">
              Channel Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-[3px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-[var(--accent)]"
            />
          </div>

          {channel?.channel_type !== 'voice' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--text-normal)] mb-1.5">
                Slowmode
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {SLOWMODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSlowmode(opt.value)}
                    className={`py-1.5 rounded-[3px] text-xs font-medium border transition-colors ${
                      slowmode === opt.value
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                        : 'bg-[var(--bg-base)] border-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-normal)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-white/[0.06]">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full px-3 py-2 rounded-[3px] border border-[var(--danger)]/40 text-[var(--danger)] hover:bg-[var(--danger-hover)] hover:text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Channel</span>
              </button>
            ) : (
              <div className="p-3 rounded-[4px] bg-[var(--bg-base)] border border-[var(--danger)]/40 space-y-2.5">
                <p className="text-xs text-[var(--text-normal)]">
                  Permanently delete <strong className="text-white">#{channel?.name}</strong> and all its messages?
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 rounded-[3px] text-xs text-[var(--text-normal)] hover:underline"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="px-3 py-1.5 rounded-[3px] bg-[var(--danger-hover)] hover:bg-[#A12828] text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    {deleting && <Loader2 className="h-3 w-3 animate-spin" />}
                    <span>Confirm Delete</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-3 bg-[var(--bg-surface)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-[3px] text-xs font-medium text-[var(--text-normal)] hover:underline"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim() || saving}
            className="px-4 py-1.5 rounded-[3px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {saving && <Loader2 className="h-3 w-3 animate-spin" />}
            <span>Save Changes</span>
          </button>
        </div>
      </form>
    </MotionModal>
  )
}
