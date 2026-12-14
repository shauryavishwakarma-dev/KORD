import { useState } from 'react'
import { m } from 'framer-motion'
import { X, Type, Image as ImageIcon, Upload, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import MotionModal from './MotionModal'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { getMaxUploadBytes, getMaxUploadMb } from '../lib/pro'

const STORY_BACKGROUNDS = [
  '#18181b',
  'linear-gradient(135deg, #09090b 0%, #27272a 100%)',
  'linear-gradient(135deg, #18181b 0%, #3f3f46 100%)',
  'linear-gradient(135deg, #000000 0%, #1e293b 100%)',
  'linear-gradient(135deg, #111827 0%, #374151 100%)',
  'linear-gradient(135deg, #1f1f23 0%, #52525b 100%)',
]

export default function CreateStoryModal({
  isOpen,
  onClose,
  currentUserId,
  onStoryCreated,
}) {
  const { toast } = useToast()
  const { profile } = useAuth()
  const maxUploadBytes = getMaxUploadBytes(profile)
  const maxUploadMb = getMaxUploadMb(profile)
  const [tab, setTab] = useState('text') // 'text' | 'media'
  const [caption, setCaption] = useState('')
  const [bgColor, setBgColor] = useState(STORY_BACKGROUNDS[1])
  const [mediaFile, setMediaFile] = useState(null)
  const [mediaPreview, setMediaPreview] = useState(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const resetAndClose = () => {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview)
    setCaption('')
    setMediaFile(null)
    setMediaPreview(null)
    setError('')
    onClose()
  }

  const handleFileChange = (file) => {
    if (!file) return
    if (file.size > maxUploadBytes) {
      setError(`Media must be ${maxUploadMb} MB or less.`)
      return
    }
    setError('')
    if (mediaPreview) URL.revokeObjectURL(mediaPreview)
    setMediaFile(file)
    setMediaPreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (tab === 'text' && !caption.trim()) {
      setError('Please enter some text for your story.')
      return
    }
    if (tab === 'media' && !mediaFile) {
      setError('Please select an image or video.')
      return
    }

    setSubmitting(true)
    try {
      let mediaUrl = null
      let mediaType = 'text'

      if (tab === 'media' && mediaFile) {
        mediaType = mediaFile.type.startsWith('video/') ? 'video' : 'image'
        const safeName = mediaFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const path = `${currentUserId}/${Date.now()}_${safeName}`

        const { error: upErr } = await supabase.storage
          .from('stories-media')
          .upload(path, mediaFile, {
            contentType: mediaFile.type || 'application/octet-stream',
          })
        if (upErr) throw upErr

        const { data } = supabase.storage.from('stories-media').getPublicUrl(path)
        mediaUrl = data.publicUrl
      }

      const { error: insErr } = await supabase.from('stories').insert({
        user_id: currentUserId,
        media_url: mediaUrl,
        media_type: mediaType,
        caption: caption.trim() || null,
        bg_color: bgColor,
      })

      if (insErr) throw insErr

      toast.success('Story published')
      if (onStoryCreated) await onStoryCreated()
      resetAndClose()
    } catch (err) {
      setError(err?.message || 'Could not publish story.')
      toast.error('Story upload failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <MotionModal isOpen={isOpen} onClose={resetAndClose} maxWidth="max-w-md">
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">Add Story (24h)</h2>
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
            { id: 'text', label: 'Text Story', icon: Type },
            { id: 'media', label: 'Media Story', icon: ImageIcon },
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
                    layoutId="story-modal-tab"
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

      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        {tab === 'text' ? (
          <>
            <div
              className="h-52 rounded-xl border border-white/[0.08] p-5 flex items-center justify-center"
              style={{ background: bgColor }}
            >
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Share a thought..."
                maxLength={280}
                rows={4}
                className="w-full bg-transparent text-center text-base font-medium text-white placeholder-zinc-400 resize-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
              />
            </div>

            <div className="flex items-center gap-2">
              {STORY_BACKGROUNDS.map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setBgColor(bg)}
                  style={{ background: bg }}
                  className={`h-7 w-7 rounded-full border transition-colors ${
                    bgColor === bg
                      ? 'border-white ring-2 ring-white/40'
                      : 'border-white/15 hover:border-white/40'
                  }`}
                  aria-label="Select background"
                />
              ))}
            </div>
          </>
        ) : (
          <>
            {mediaPreview ? (
              <div className="relative h-52 rounded-xl overflow-hidden border border-white/[0.08] bg-black flex items-center justify-center">
                {mediaFile?.type.startsWith('video/') ? (
                  <video
                    src={mediaPreview}
                    controls
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <img
                    src={mediaPreview}
                    alt="Story preview"
                    className="max-h-full max-w-full object-contain"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(mediaPreview)
                    setMediaFile(null)
                    setMediaPreview(null)
                  }}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-black/80 text-white hover:bg-black"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <label className="h-44 rounded-xl border border-dashed border-white/15 bg-[#0c0c0f] hover:bg-white/[0.03] flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="h-6 w-6 text-zinc-400" />
                <span className="text-xs font-medium text-zinc-300">
                  Click to upload image or short video
                </span>
                <span className="text-[11px] text-zinc-500">Max {maxUploadMb} MB</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
            )}

            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Add a caption (optional)..."
              maxLength={180}
              className="w-full px-3.5 py-2.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
            />
          </>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white font-medium text-sm rounded-md disabled:opacity-50 flex items-center justify-center gap-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Share Story</span>
        </button>
      </form>
    </MotionModal>
  )
}
