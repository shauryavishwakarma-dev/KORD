import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { m } from 'framer-motion'
import { Search } from 'lucide-react'

const EMOJI_CATEGORIES = [
  {
    id: 'smileys',
    label: 'Smileys',
    icon: '😀',
    items: [
      { e: '😀', k: 'grinning happy smile' },
      { e: '😂', k: 'joy laugh tears' },
      { e: '🤣', k: 'rofl laugh' },
      { e: '😊', k: 'blush smile warm' },
      { e: '😍', k: 'heart eyes love' },
      { e: '🥳', k: 'party celebrate' },
      { e: '😎', k: 'cool sunglasses' },
      { e: '🤔', k: 'thinking hmm' },
      { e: '😅', k: 'sweat nervous laugh' },
      { e: '😭', k: 'cry sob sad' },
      { e: '😤', k: 'triumph huff' },
      { e: '🤯', k: 'mind blown shocked' },
      { e: '😴', k: 'sleep tired zzz' },
      { e: '🫡', k: 'salute respect' },
      { e: '🫠', k: 'melting awkward' },
      { e: '😬', k: 'grimace yikes' },
      { e: '🙃', k: 'upside down silly' },
      { e: '😉', k: 'wink' },
      { e: '😇', k: 'angel innocent' },
      { e: '🤩', k: 'star struck excited' },
    ],
  },
  {
    id: 'gestures',
    label: 'Gestures',
    icon: '👍',
    items: [
      { e: '👍', k: 'thumbs up like yes' },
      { e: '👎', k: 'thumbs down no' },
      { e: '👏', k: 'clap applause bravo' },
      { e: '🙌', k: 'hands up hooray' },
      { e: '🙏', k: 'pray please thanks' },
      { e: '🤝', k: 'handshake deal agree' },
      { e: '✌️', k: 'peace victory' },
      { e: '🤞', k: 'fingers crossed luck' },
      { e: '👌', k: 'ok perfect' },
      { e: '🫶', k: 'heart hands love' },
      { e: '👋', k: 'wave hello bye' },
      { e: '💪', k: 'muscle strong flex' },
      { e: '👀', k: 'eyes look watching' },
      { e: '🫵', k: 'point you' },
      { e: '🤙', k: 'call me shaka' },
      { e: '✊', k: 'fist solidarity' },
    ],
  },
  {
    id: 'hearts',
    label: 'Hearts',
    icon: '❤️',
    items: [
      { e: '❤️', k: 'red heart love' },
      { e: '🖤', k: 'black heart dark' },
      { e: '🤍', k: 'white heart pure' },
      { e: '🩷', k: 'pink heart' },
      { e: '💙', k: 'blue heart' },
      { e: '💚', k: 'green heart' },
      { e: '💛', k: 'yellow heart' },
      { e: '💜', k: 'purple heart' },
      { e: '🧡', k: 'orange heart' },
      { e: '💔', k: 'broken heart' },
      { e: '❤️‍🔥', k: 'heart on fire passion' },
      { e: '✨', k: 'sparkles magic shine' },
      { e: '🔥', k: 'fire lit hot' },
      { e: '💯', k: '100 hundred perfect' },
      { e: '⚡', k: 'lightning bolt fast' },
      { e: '🌟', k: 'star glow' },
    ],
  },
  {
    id: 'objects',
    label: 'Objects',
    icon: '💻',
    items: [
      { e: '💻', k: 'laptop computer code' },
      { e: '📱', k: 'phone mobile' },
      { e: '🎧', k: 'headphones music' },
      { e: '☕', k: 'coffee cafe' },
      { e: '🚀', k: 'rocket launch ship' },
      { e: '🎯', k: 'target bullseye goal' },
      { e: '🔕', k: 'bell mute silent' },
      { e: '📌', k: 'pin' },
      { e: '🎉', k: 'confetti party' },
      { e: '🏆', k: 'trophy win' },
      { e: '💡', k: 'idea lightbulb' },
      { e: '🔒', k: 'lock security' },
      { e: '📷', k: 'camera photo' },
      { e: '🎤', k: 'mic voice' },
      { e: '🏖️', k: 'beach vacation' },
      { e: '✅', k: 'check done yes' },
    ],
  },
]

const PICKER_WIDTH = 288
const PICKER_HEIGHT = 310

export default function EmojiPicker({
  isOpen,
  anchorRef,
  onSelect,
  onClose,
  placement = 'top', // 'top' | 'bottom' | 'right'
}) {
  const [category, setCategory] = useState('smileys')
  const [query, setQuery] = useState('')
  const [coords, setCoords] = useState({ top: 0, left: 0 })
  const pickerRef = useRef(null)

  useLayoutEffect(() => {
    if (!isOpen || !anchorRef?.current) return

    const updatePos = () => {
      const rect = anchorRef.current.getBoundingClientRect()
      const vw = window.innerWidth
      const vh = window.innerHeight
      const pad = 10

      let left = rect.left
      let top = rect.top - PICKER_HEIGHT - 8

      if (placement === 'bottom') {
        top = rect.bottom + 8
      } else if (placement === 'right') {
        left = rect.right + 10
        top = rect.bottom - PICKER_HEIGHT
      } else {
        // 'top' with automatic flip if not enough room above
        if (top < pad) {
          top = rect.bottom + 8
        }
      }

      left = Math.max(pad, Math.min(left, vw - PICKER_WIDTH - pad))
      top = Math.max(pad, Math.min(top, vh - PICKER_HEIGHT - pad))

      setCoords({ top, left })
    }

    updatePos()
    window.addEventListener('resize', updatePos)
    window.addEventListener('scroll', updatePos, true)
    return () => {
      window.removeEventListener('resize', updatePos)
      window.removeEventListener('scroll', updatePos, true)
    }
  }, [isOpen, anchorRef, placement])

  useEffect(() => {
    if (!isOpen) {
      setQuery('')
      return
    }

    const handleMouseDown = (e) => {
      if (
        pickerRef.current?.contains(e.target) ||
        anchorRef?.current?.contains(e.target)
      ) {
        return
      }
      onClose?.()
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose?.()
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, anchorRef, onClose])

  const displayedEmojis = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q) {
      return EMOJI_CATEGORIES.flatMap((c) => c.items).filter(
        (item) => item.k.includes(q) || item.e.includes(q)
      )
    }
    return EMOJI_CATEGORIES.find((c) => c.id === category)?.items || []
  }, [query, category])

  if (!isOpen) return null

  return createPortal(
    <m.div
      ref={pickerRef}
      initial={{ opacity: 0, scale: 0.95, y: 4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 4 }}
      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
      style={{
        position: 'fixed',
        top: coords.top,
        left: coords.left,
        width: PICKER_WIDTH,
      }}
      className="z-[90] obsidian-elevated backdrop-blur-xl rounded-2xl p-3 shadow-2xl select-none"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {/* Search */}
      <div className="relative mb-2.5">
        <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search emoji..."
          autoFocus
          className="w-full pl-8 pr-2.5 py-1.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
        />
      </div>

      {/* Category Tabs */}
      {!query.trim() && (
        <div className="grid grid-cols-4 gap-1 p-0.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl mb-2.5">
          {EMOJI_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              title={cat.label}
              className={`py-1 rounded-lg text-xs transition-colors flex items-center justify-center ${
                category === cat.id
                  ? 'bg-white/15 text-white'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <span>{cat.icon}</span>
            </button>
          ))}
        </div>
      )}

      {/* Emoji Grid */}
      <div className="h-[188px] overflow-y-auto grid grid-cols-7 gap-1 content-start pr-0.5">
        {displayedEmojis.length === 0 ? (
          <p className="col-span-7 py-10 text-center text-xs text-zinc-500">
            No matching emojis
          </p>
        ) : (
          displayedEmojis.map((item) => (
            <button
              key={item.e}
              type="button"
              onClick={() => onSelect?.(item.e)}
              className="h-8 w-8 rounded-lg hover:bg-white/10 active:scale-90 text-lg flex items-center justify-center transition-all"
            >
              {item.e}
            </button>
          ))
        )}
      </div>
    </m.div>,
    document.body
  )
}
