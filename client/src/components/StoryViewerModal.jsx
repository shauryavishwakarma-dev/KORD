import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { X, Trash2, Eye, ChevronUp, ChevronDown } from 'lucide-react'
import { supabase } from '../lib/supabase'

const STORY_DURATION_MS = 5000

export default function StoryViewerModal({
  storyGroup, // { userId, profile, stories }
  currentUserId,
  profilesById,
  onClose,
  onStoryViewed,
  onDeleteStory,
}) {
  const [index, setIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [viewersOpen, setViewersOpen] = useState(false)
  const [viewers, setViewers] = useState([])
  const videoRef = useRef(null)

  const stories = storyGroup?.stories || []
  const activeStory = stories[index] || null
  const isOwn = storyGroup?.userId === currentUserId

  useEffect(() => {
    setIndex(0)
    setProgress(0)
    setViewersOpen(false)
  }, [storyGroup?.userId])

  const goNext = useCallback(() => {
    if (index < stories.length - 1) {
      setIndex((i) => i + 1)
      setProgress(0)
      setViewersOpen(false)
    } else {
      onClose()
    }
  }, [index, stories.length, onClose])

  const goPrev = useCallback(() => {
    if (index > 0) {
      setIndex((i) => i - 1)
      setProgress(0)
      setViewersOpen(false)
    }
  }, [index])

  // Keyboard navigation
  useEffect(() => {
    if (!storyGroup) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') goNext()
      if (e.key === 'ArrowLeft') goPrev()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [storyGroup, onClose, goNext, goPrev])

  // Record view for others' stories, or load viewers for own story
  useEffect(() => {
    if (!activeStory || !currentUserId) return

    if (!isOwn) {
      supabase
        .from('story_views')
        .upsert(
          { story_id: activeStory.id, viewer_id: currentUserId },
          { onConflict: 'story_id,viewer_id', ignoreDuplicates: true }
        )
        .then(() => {
          onStoryViewed?.(activeStory.id)
        })
    } else {
      supabase
        .from('story_views')
        .select('viewer_id, viewed_at')
        .eq('story_id', activeStory.id)
        .order('viewed_at', { ascending: false })
        .then(({ data }) => {
          setViewers(data || [])
        })
    }
  }, [activeStory?.id, currentUserId, isOwn, onStoryViewed])

  // Auto-advance timer for text / image stories
  useEffect(() => {
    if (!activeStory || activeStory.media_type === 'video' || paused) return

    const interval = setInterval(() => {
      setProgress((prev) => {
        const next = prev + (50 / STORY_DURATION_MS) * 100
        if (next >= 100) {
          clearInterval(interval)
          goNext()
          return 100
        }
        return next
      })
    }, 50)

    return () => clearInterval(interval)
  }, [activeStory?.id, activeStory?.media_type, paused, goNext])

  // Pause/resume video on hold
  useEffect(() => {
    const vid = videoRef.current
    if (!vid) return
    if (paused) vid.pause()
    else vid.play().catch(() => {})
  }, [paused])

  if (!storyGroup || !activeStory) return null

  const handleDelete = async () => {
    await onDeleteStory?.(activeStory.id)
    if (stories.length <= 1) {
      onClose()
    } else if (index >= stories.length - 1) {
      setIndex((i) => Math.max(0, i - 1))
    }
  }

  return (
    <AnimatePresence>
      <m.div
        role="dialog"
        aria-modal="true"
        aria-label={`Story by ${isOwn ? 'you' : storyGroup.profile?.username || 'user'}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center p-4"
      >
        <m.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className="relative w-full max-w-md h-[84vh] max-h-[760px] rounded-2xl overflow-hidden border border-white/10 bg-[#0c0c0f] flex flex-col select-none shadow-2xl"
        onMouseDown={() => setPaused(true)}
        onMouseUp={() => setPaused(false)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
      >
        {/* Top Segmented Progress Bars */}
        <div className="absolute top-0 inset-x-0 z-20 p-3 bg-gradient-to-b from-black/80 to-transparent space-y-2.5">
          <div className="flex gap-1">
            {stories.map((s, i) => (
              <div key={s.id} className="flex-1 h-1 rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-75"
                  style={{
                    width: i < index ? '100%' : i === index ? `${progress}%` : '0%',
                  }}
                />
              </div>
            ))}
          </div>

          {/* Author & Actions */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-full bg-zinc-800 border border-zinc-700 text-white text-[11px] font-bold uppercase flex items-center justify-center shrink-0">
                {storyGroup.profile?.username?.slice(0, 2) || '?'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {isOwn ? 'Your Story' : storyGroup.profile?.username}
                </p>
                <p className="text-[10px] text-zinc-400">
                  {new Date(activeStory.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>

            <div
              className="flex items-center gap-1"
              onMouseDown={(e) => e.stopPropagation()}
            >
              {isOwn && (
                <button
                  type="button"
                  onClick={handleDelete}
                  title="Delete story"
                  className="p-1.5 rounded-lg text-zinc-300 hover:text-red-400 hover:bg-black/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close story viewer"
                className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-black/40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Click Zones for Prev / Next */}
        <div className="absolute inset-0 z-10 flex">
          <div className="w-1/3 h-full cursor-pointer" onClick={goPrev} />
          <div className="w-2/3 h-full cursor-pointer" onClick={goNext} />
        </div>

        {/* Story Content */}
        <div
          className="flex-1 flex items-center justify-center p-6"
          style={{
            background:
              activeStory.media_type === 'text'
                ? activeStory.bg_color || '#18181b'
                : '#000000',
          }}
        >
          {activeStory.media_type === 'text' && (
            <p className="text-xl font-medium text-white text-center leading-relaxed break-words">
              {activeStory.caption}
            </p>
          )}

          {activeStory.media_type === 'image' && (
            <img
              src={activeStory.media_url}
              alt={activeStory.caption || 'Story'}
              className="max-h-full max-w-full object-contain"
            />
          )}

          {activeStory.media_type === 'video' && (
            <video
              ref={videoRef}
              src={activeStory.media_url}
              autoPlay
              playsInline
              onTimeUpdate={(e) => {
                const v = e.currentTarget
                if (v.duration > 0) setProgress((v.currentTime / v.duration) * 100)
              }}
              onEnded={goNext}
              className="max-h-full max-w-full object-contain"
            />
          )}
        </div>

        {/* Caption for Media Story */}
        {activeStory.media_type !== 'text' && activeStory.caption && (
          <div className="absolute bottom-14 inset-x-0 z-20 px-5 py-2 text-center pointer-events-none">
            <p className="inline-block px-3 py-1.5 rounded-xl bg-black/70 text-xs text-white">
              {activeStory.caption}
            </p>
          </div>
        )}

        {/* Own Story Viewers Drawer */}
        {isOwn && (
          <div
            className="relative z-20 border-t border-zinc-800 bg-zinc-950/95"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setViewersOpen((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs text-zinc-200 hover:bg-zinc-900"
            >
              <span className="flex items-center gap-2 font-medium">
                <Eye className="h-3.5 w-3.5 text-zinc-400" />
                <span>Viewed by {viewers.length}</span>
              </span>
              {viewersOpen ? (
                <ChevronDown className="h-4 w-4 text-zinc-400" />
              ) : (
                <ChevronUp className="h-4 w-4 text-zinc-400" />
              )}
            </button>

            {viewersOpen && (
              <div className="max-h-40 overflow-y-auto px-4 pb-3 space-y-2 border-t border-zinc-900">
                {viewers.length === 0 ? (
                  <p className="text-xs text-zinc-500 pt-2">No views yet.</p>
                ) : (
                  viewers.map((v) => (
                    <div
                      key={v.viewer_id}
                      className="flex items-center justify-between pt-2 text-xs"
                    >
                      <span className="text-zinc-200 font-medium">
                        {profilesById[v.viewer_id]?.username || 'User'}
                      </span>
                      <span className="text-zinc-500 text-[10px]">
                        {new Date(v.viewed_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
        </m.div>
      </m.div>
    </AnimatePresence>
  )
}
