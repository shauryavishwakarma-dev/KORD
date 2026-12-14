import { useEffect, useState } from 'react'
import { X, AlertTriangle, Loader2 } from 'lucide-react'
import MotionModal from './MotionModal'

/**
 * Discord-style confirmation modal for deleting a server, channel, or leaving.
 * When `requireTypedName` is provided, the user must type it exactly to unlock delete.
 */
export default function DeleteConfirmModal({
  isOpen,
  onClose,
  title,
  description,
  requireTypedName = '',
  confirmLabel = 'Delete',
  onConfirm,
}) {
  const [typed, setTyped] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setTyped('')
      setSubmitting(false)
    }
  }, [isOpen])

  const canConfirm = !requireTypedName || typed.trim() === requireTypedName.trim()

  const handleConfirm = async (e) => {
    e.preventDefault()
    if (!canConfirm || submitting) return
    setSubmitting(true)
    try {
      await onConfirm?.()
      onClose?.()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-[440px]">
      <form onSubmit={handleConfirm}>
        <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-[4px] bg-[var(--danger-hover)]/15 text-[var(--danger)] flex items-center justify-center shrink-0">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <h2 className="text-base font-semibold text-[var(--text-bright)]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-bright)] hover:bg-white/[0.06]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pb-4 space-y-3">
          <p className="text-sm text-[var(--text-normal)] leading-relaxed">{description}</p>

          {requireTypedName && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--text-normal)] mb-1.5">
                Enter Server Name
              </label>
              <input
                type="text"
                autoFocus
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={requireTypedName}
                className="w-full px-3 py-2 rounded-[3px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] placeholder-[var(--text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-[var(--accent)]"
              />
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-[var(--bg-surface)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[3px] text-xs font-medium text-[var(--text-normal)] hover:underline"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canConfirm || submitting}
            className="px-4 py-2 rounded-[3px] bg-[var(--danger-hover)] hover:bg-[#A12828] text-white text-xs font-medium disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-colors"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </form>
    </MotionModal>
  )
}
