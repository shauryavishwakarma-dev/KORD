import { useState } from 'react'
import { m } from 'framer-motion'
import { X, BarChart3, Plus, Trash2, Loader2 } from 'lucide-react'
import MotionModal from './MotionModal'

export default function CreatePollModal({ isOpen, onClose, onCreatePoll }) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [allowMultiple, setAllowMultiple] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const resetAndClose = () => {
    setQuestion('')
    setOptions(['', ''])
    setAllowMultiple(false)
    setError('')
    onClose()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const cleanQ = question.trim()
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean)
    if (!cleanQ || cleanOpts.length < 2) {
      setError('Enter a question and at least 2 options.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await onCreatePoll({
        question: cleanQ,
        options: cleanOpts.map((text, idx) => ({ id: `opt_${idx + 1}`, text })),
        allow_multiple: allowMultiple,
      })
      resetAndClose()
    } catch (err) {
      setError(err?.message || 'Could not create poll.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <MotionModal isOpen={isOpen} onClose={resetAndClose} maxWidth="max-w-md">
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-zinc-400" />
          <h2 className="text-base font-semibold text-white">Create Poll</h2>
        </div>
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
            Question
          </label>
          <input
            type="text"
            required
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Where should we ship next?"
            autoFocus
            className="w-full px-3.5 py-2.5 bg-[var(--bg-base)] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-zinc-400">Options</label>
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={opt}
                onChange={(e) =>
                  setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                }
                placeholder={`Option ${idx + 1}`}
                className="flex-1 px-3 py-2 bg-[var(--bg-base)] border border-white/[0.08] rounded-xl text-xs text-white placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}

          {options.length < 6 && (
            <button
              type="button"
              onClick={() => setOptions((prev) => [...prev, ''])}
              className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1 pt-1"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add option</span>
            </button>
          )}
        </div>

        <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-base)] border border-white/[0.08] cursor-pointer">
          <span className="text-xs font-medium text-zinc-200">Allow multiple answers</span>
          <input
            type="checkbox"
            checked={allowMultiple}
            onChange={(e) => setAllowMultiple(e.target.checked)}
            className="h-4 w-4 accent-white"
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white font-medium text-sm rounded-md disabled:opacity-50 flex items-center justify-center gap-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Post Poll</span>
        </button>
      </form>
    </MotionModal>
  )
}
