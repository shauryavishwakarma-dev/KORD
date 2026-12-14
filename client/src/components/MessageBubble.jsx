import { useEffect, useMemo, useRef, useState } from 'react'
import { m } from 'framer-motion'
import {
  Check,
  CheckCheck,
  MessageSquare,
  Pin,
  Pencil,
  Trash2,
  X,
  FileText,
  Download,
  Play,
  Pause,
  Plus,
  RotateCcw,
  Reply,
  Forward,
  Copy,
} from 'lucide-react'
import { formatDuration, formatFileSize } from '../lib/formatters'
import EmojiPicker from './EmojiPicker'
import MobileBottomSheet from './MobileBottomSheet'

const QUICK_REACTIONS = ['👍', '❤️', '😂', '🔥', '👀']

function formatDiscordTimestamp(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  const now = new Date()
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  if (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  ) {
    return `Today at ${time}`
  }

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()
  ) {
    return `Yesterday at ${time}`
  }

  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${time}`
}

function formatGutterTime(isoString) {
  if (!isoString) return ''
  return new Date(isoString).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function SpoilerPill({ text }) {
  const [revealed, setRevealed] = useState(false)
  return (
    <button
      type="button"
      onClick={() => setRevealed((r) => !r)}
      className={`px-1.5 py-0.5 rounded text-xs transition-all ${
        revealed
          ? 'bg-white/10 text-zinc-100'
          : 'bg-zinc-800 text-transparent blur-[3px] select-none hover:bg-zinc-700'
      }`}
      title={revealed ? 'Click to hide spoiler' : 'Click to reveal spoiler'}
    >
      {text}
    </button>
  )
}

function CodeBlockCard({ lang, code }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard?.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="my-1.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] overflow-hidden max-w-2xl">
      <div className="px-3 py-1.5 border-b border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-zinc-400">
        <span>{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 hover:text-white transition-colors"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 text-xs font-mono text-zinc-200 overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function renderInlineTokens(text, isOwnBubble = false) {
  if (!text) return null
  const tokenRegex =
    /(\|\|[^|]+\|\||https?:\/\/[^\s]+|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|@[a-zA-Z0-9_.-]+)/g
  const parts = text.split(tokenRegex)

  return parts.map((part, idx) => {
    if (!part) return null
    if (part.startsWith('||') && part.endsWith('||') && part.length > 4) {
      return <SpoilerPill key={idx} text={part.slice(2, -2)} />
    }
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline-offset-2 hover:underline break-all ${
            isOwnBubble ? 'text-white' : 'text-[var(--text-link)]'
          }`}
        >
          {part}
        </a>
      )
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className={`font-mono text-[12px] px-1.5 py-0.5 rounded ${
            isOwnBubble
              ? 'bg-black/10 text-zinc-900'
              : 'bg-[var(--bg-base)] border border-white/[0.08] text-zinc-200'
          }`}
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      )
    }
    if (part.startsWith('@') && part.length > 1) {
      return (
        <span
          key={idx}
          className={`font-medium px-1 rounded transition-colors ${
            isOwnBubble
              ? 'bg-white/20 text-white'
              : 'bg-[var(--accent)]/25 text-[#C9CDFB] hover:bg-[var(--accent)] hover:text-white'
          }`}
        >
          {part}
        </span>
      )
    }
    return <span key={idx}>{part}</span>
  })
}

function renderRichBody(text, isOwnBubble = false) {
  if (!text) return null
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g
  const segments = []
  let lastIndex = 0
  let match

  while ((match = fenceRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: text.slice(lastIndex, match.index) })
    }
    segments.push({ type: 'code', lang: match[1], code: match[2].trimEnd() })
    lastIndex = fenceRegex.lastIndex
  }
  if (lastIndex < text.length) {
    segments.push({ type: 'text', content: text.slice(lastIndex) })
  }

  return segments.map((seg, idx) =>
    seg.type === 'code' ? (
      <CodeBlockCard key={idx} lang={seg.lang} code={seg.code} />
    ) : (
      <span key={idx} className="whitespace-pre-wrap break-words">
        {renderInlineTokens(seg.content, isOwnBubble)}
      </span>
    )
  )
}

function VoiceNoteEmbed({ src }) {
  const audioRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)

  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
      setPlaying(false)
    } else {
      audio.play()
      setPlaying(true)
    }
  }

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0

  return (
    <div className="mt-1.5 inline-flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] min-w-[240px]">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false)
          setCurrentTime(0)
        }}
      />
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className="h-8 w-8 rounded-full bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] active:opacity-90 flex items-center justify-center shrink-0 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
      >
        {playing ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5 ml-0.5" aria-hidden="true" />}
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="h-1.5 w-full rounded-full overflow-hidden bg-zinc-800">
          <div className="h-full bg-[var(--accent)] transition-all" style={{ width: `${progress}%` }} />
        </div>
        <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono tabular-nums">
          <span>{formatDuration(playing ? currentTime : duration)}</span>
          <span>Voice Note</span>
        </div>
      </div>
    </div>
  )
}

export default function MessageBubble({
  message,
  isOwn,
  currentUserId,
  isChannel = false,
  inThread = false,
  isGroupedWithPrev = false,
  isFirstMessage = false,
  chatLayout = 'cozy', // 'cozy' | 'bubbles'
  isHighlighted = false,
  replyToMessage = null,
  replyToSenderName = '',
  forceEditMessageId = null,
  onClearForceEdit,
  senderProfile,
  senderName,
  roleColor,
  reactions = [],
  replyCount = 0,
  onToggleReaction,
  onOpenThread,
  onTogglePin,
  onEditMessage,
  onDeleteMessage,
  onRetryMessage,
  onReplyMessage,
  onForwardMessage,
  onJumpToMessage,
  onOpenImage,
  onOpenProfile,
  onContextMenu,
}) {
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(message.text || '')
  const [savingEdit, setSavingEdit] = useState(false)
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false)
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)
  const plusBtnRef = useRef(null)
  const longPressTimerRef = useRef(null)

  useEffect(() => {
    if (forceEditMessageId && forceEditMessageId === message.id && isOwn && isChannel) {
      setEditText(message.text || '')
      setEditing(true)
      onClearForceEdit?.()
    }
  }, [forceEditMessageId, message.id, message.text, isOwn, isChannel, onClearForceEdit])

  const groupedReactions = useMemo(() => {
    const map = new Map()
    for (const r of reactions) {
      const entry = map.get(r.emoji) || { emoji: r.emoji, count: 0, reactedByMe: false }
      entry.count += 1
      if (r.user_id === currentUserId) entry.reactedByMe = true
      map.set(r.emoji, entry)
    }
    return Array.from(map.values())
  }, [reactions, currentUserId])

  const renderTicks = () => {
    if (!isOwn || isChannel || message._status) return null
    if (message.status === 'read') {
      return <CheckCheck className="h-3 w-3 text-sky-400 inline ml-1" aria-label="Read" />
    }
    if (message.status === 'delivered') {
      return <CheckCheck className="h-3 w-3 text-zinc-500 inline ml-1" aria-label="Delivered" />
    }
    return <Check className="h-3 w-3 text-zinc-500 inline ml-1" aria-label="Sent" />
  }

  const handleSaveEdit = async (e) => {
    e?.preventDefault()
    const trimmed = editText.trim()
    if (!trimmed || trimmed === message.text) {
      setEditing(false)
      setEditText(message.text || '')
      return
    }
    setSavingEdit(true)
    try {
      await onEditMessage(message.id, trimmed)
      setEditing(false)
    } finally {
      setSavingEdit(false)
    }
  }

  const displayName = senderName || senderProfile?.username || 'Member'
  const avatarUrl = senderProfile?.avatar
  const isBubbleMode = chatLayout === 'bubbles'

  const hoverToolbar = !editing && (
    <div
      className={`hidden md:block absolute ${
        isFirstMessage ? 'top-full pt-1' : '-top-4 pb-1'
      } ${isBubbleMode && isOwn ? 'left-4' : 'right-4'} ${
        reactionPickerOpen
          ? 'opacity-100 pointer-events-auto'
          : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto'
      } transition-opacity duration-150 z-40`}
    >
      <div className="flex items-center gap-0.5 px-1 py-0.5 rounded-[4px] bg-[var(--bg-elevated)] border border-[#26272D] shadow-sm">
        {QUICK_REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onToggleReaction?.(message.id, emoji)}
            className="h-6 w-6 rounded hover:bg-white/10 active:opacity-90 text-xs flex items-center justify-center transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            title={`React with ${emoji}`}
          >
            {emoji}
          </button>
        ))}

        <button
          ref={plusBtnRef}
          type="button"
          onClick={() => setReactionPickerOpen((o) => !o)}
          className={`h-6 w-6 rounded hover:bg-white/10 active:opacity-90 flex items-center justify-center transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            reactionPickerOpen ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
          }`}
          title="More emojis"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <EmojiPicker
          isOpen={reactionPickerOpen}
          anchorRef={plusBtnRef}
          placement={isFirstMessage ? 'bottom' : 'top'}
          onSelect={(emoji) => {
            onToggleReaction?.(message.id, emoji)
            setReactionPickerOpen(false)
          }}
          onClose={() => setReactionPickerOpen(false)}
        />

        {!inThread && onReplyMessage && (
          <button
            type="button"
            onClick={() => onReplyMessage(message)}
            title="Reply"
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Reply className="h-3.5 w-3.5" />
          </button>
        )}

        {!inThread && onForwardMessage && (
          <button
            type="button"
            onClick={() => onForwardMessage(message)}
            title="Forward"
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Forward className="h-3.5 w-3.5" />
          </button>
        )}

        {isChannel && !inThread && onOpenThread && (
          <button
            type="button"
            onClick={() => onOpenThread(message)}
            title="Reply in Thread"
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <MessageSquare className="h-3.5 w-3.5" />
          </button>
        )}

                {!inThread && onTogglePin && (
          <button
            type="button"
            onClick={() => onTogglePin(message)}
            title={message.is_pinned ? 'Unpin' : 'Pin'}
            className={`p-1.5 rounded hover:bg-white/10 transition-colors ${
              message.is_pinned ? 'text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>
        )}

                {isOwn && onEditMessage && message.text && (
          <button
            type="button"
            onClick={() => {
              setEditText(message.text || '')
              setEditing(true)
            }}
            title="Edit"
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}

                {isOwn && onDeleteMessage && (
          <button
            type="button"
            onClick={() => onDeleteMessage(message.id)}
            title="Delete"
            className="p-1.5 rounded text-zinc-400 hover:text-red-400 hover:bg-white/10 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  )

  const quotedHeader = replyToMessage && (
    <button
      type="button"
      onClick={() => onJumpToMessage?.(replyToMessage.id)}
      className="flex items-center gap-2 mb-1 text-left group/reply max-w-full"
    >
      <span className="w-4 h-3 border-l-2 border-t-2 border-zinc-600 rounded-tl-md shrink-0 mt-1" />
      <span className="text-[11px] text-zinc-400 group-hover/reply:text-zinc-200 truncate">
        <strong className="font-semibold text-zinc-300">
          @{replyToSenderName || 'Member'}
        </strong>{' '}
        {replyToMessage.text || replyToMessage.attachment_name || 'Attachment'}
      </span>
    </button>
  )

  return (
    <m.div
      id={`msg-${message.id}`}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      onContextMenu={(e) =>
        onContextMenu?.(e, message, {
          onReply: onReplyMessage,
          onEdit: () => setEditing(true),
        })
      }
      onTouchStart={() => {
        if (window.innerWidth >= 768) return
        longPressTimerRef.current = setTimeout(() => {
          setMobileSheetOpen(true)
        }, 350)
      }}
      onTouchEnd={() => {
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current)
          longPressTimerRef.current = null
        }
      }}
      onTouchMove={() => {
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current)
          longPressTimerRef.current = null
        }
      }}
      className={`group relative flex ${
        isBubbleMode
          ? `flex-col px-4 ${isOwn ? 'items-end' : 'items-start'} ${
              isGroupedWithPrev ? 'mt-0.5' : 'mt-3'
            }`
          : `items-start gap-4 px-4 hover:bg-[var(--bg-msg-hover)] ${
              isGroupedWithPrev ? 'py-[2px]' : 'mt-[17px] py-[2px]'
            }`
      } ${message.is_pinned ? 'bg-amber-500/[0.04]' : ''} ${
        isHighlighted ? 'ring-1 ring-white/40 bg-white/[0.06]' : ''
      } transition-colors duration-100`}
    >
      {hoverToolbar}

      {!isBubbleMode && (
        <div className="w-10 shrink-0 flex justify-center">
          {!isGroupedWithPrev ? (
            <button
              type="button"
              onClick={() => senderProfile && onOpenProfile?.(senderProfile)}
              className="h-10 w-10 rounded-full bg-[#18181d] border border-white/10 text-zinc-200 text-xs font-bold uppercase flex items-center justify-center overflow-hidden hover:opacity-90 transition-opacity"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                displayName.slice(0, 2)
              )}
            </button>
          ) : (
            <span className="opacity-0 group-hover:opacity-100 text-[10px] font-mono tabular-nums text-zinc-500 leading-6 select-none transition-opacity">
              {formatGutterTime(message.created_at)}
            </span>
          )}
        </div>
      )}

      <div
        className={`${
          isBubbleMode
            ? `max-w-[72%] rounded-2xl px-4 py-2.5 text-sm ${
                isOwn
                  ? 'bg-[var(--accent)] text-white rounded-br-sm shadow-sm'
                  : 'bg-[var(--bg-bubble-in)] border border-[var(--border-hairline)] text-zinc-100 rounded-bl-sm'
              }`
            : 'flex-1 min-w-0'
        }`}
      >
        {quotedHeader}

        {message.is_forwarded && (
          <p className="text-[10px] italic text-zinc-500 flex items-center gap-1 mb-0.5">
            <Forward className="h-2.5 w-2.5" />
            <span>Forwarded</span>
          </p>
        )}

        {!isGroupedWithPrev && !isBubbleMode && (
          <div className="flex items-baseline gap-2 mb-0.5">
            <button
              type="button"
              onClick={() => senderProfile && onOpenProfile?.(senderProfile)}
              className="text-sm font-semibold hover:underline truncate"
              style={{ color: roleColor || '#ffffff' }}
            >
              {displayName}
            </button>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {formatDiscordTimestamp(message.created_at)}
            </span>
            {message.is_pinned && (
              <span className="inline-flex items-center gap-1 text-[10px] text-amber-300 font-medium">
                <Pin className="h-2.5 w-2.5" />
                Pinned
              </span>
            )}
          </div>
        )}

        {editing ? (
          <form onSubmit={handleSaveEdit} className="space-y-1.5 my-1 max-w-xl">
            <input
              type="text"
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setEditing(false)
                  setEditText(message.text || '')
                }
              }}
              autoFocus
              className="w-full px-3 py-2 rounded-lg bg-[var(--surface-input)] border border-white/15 text-sm text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/30"
            />
            <div className="flex items-center gap-2 text-[11px] text-zinc-400">
              <button
                type="button"
                onClick={() => {
                  setEditing(false)
                  setEditText(message.text || '')
                }}
                className="hover:text-white inline-flex items-center gap-1"
              >
                <X className="h-3 w-3" /> Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="text-white font-medium hover:underline"
              >
                Save
              </button>
            </div>
          </form>
        ) : (
          message.text && (
            <div
              className={`text-sm leading-relaxed ${
                isBubbleMode && isOwn ? 'text-white' : 'text-[var(--text-normal)]'
              }`}
            >
              {renderRichBody(message.text, isBubbleMode && isOwn)}
              {message.edited_at && (
                <span className="ml-1.5 text-[10px] text-zinc-500">(edited)</span>
              )}
              {renderTicks()}
            </div>
          )
        )}

        {message.attachment_url && message.attachment_type === 'image' && (
          <button
            type="button"
            onClick={() => onOpenImage?.(message)}
            className="mt-1.5 block rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-elevated)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
          >
            <img
              src={message.attachment_url}
              alt={message.attachment_name || 'Attachment'}
              className="max-h-72 w-auto object-cover hover:opacity-95 transition-opacity"
            />
          </button>
        )}

        {message.attachment_url && message.attachment_type === 'audio' && (
          <VoiceNoteEmbed src={message.attachment_url} />
        )}

        {message.attachment_url && message.attachment_type === 'document' && (
          <a
            href={message.attachment_url}
            target="_blank"
            rel="noopener noreferrer"
            download={message.attachment_name || 'file'}
            className="mt-1.5 inline-flex items-center gap-3 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] hover:border-white/20 text-zinc-100 max-w-sm transition-colors"
          >
            <div className="h-9 w-9 rounded-lg bg-[var(--bg-base)] border border-white/[0.08] flex items-center justify-center text-zinc-300 shrink-0">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium truncate">
                {message.attachment_name || 'Document'}
              </p>
              <p className="text-[10px] text-zinc-500 tabular-nums">
                {formatFileSize(message.attachment_size)}
              </p>
            </div>
            <Download className="h-4 w-4 text-zinc-400 shrink-0" />
          </a>
        )}

        {message._status === 'sending' && (
          <span className="block text-[10px] text-zinc-500 mt-0.5">Sending...</span>
        )}
        {message._status === 'failed' && (
          <button
            type="button"
            onClick={() => onRetryMessage?.(message)}
            className="mt-0.5 text-[11px] text-red-400 hover:text-red-300 font-medium inline-flex items-center gap-1"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Failed to send — Retry</span>
          </button>
        )}

        {(groupedReactions.length > 0 || (isChannel && !inThread && replyCount > 0)) && (
          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
            {groupedReactions.map((r) => (
              <m.button
                key={r.emoji}
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.14 }}
                onClick={() => onToggleReaction?.(message.id, r.emoji)}
                className={`px-2 py-0.5 rounded-md text-xs flex items-center gap-1 border active:opacity-90 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  r.reactedByMe
                    ? 'bg-[var(--accent)]/20 border-[var(--accent)] text-white'
                    : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-zinc-400 hover:border-white/20'
                }`}
              >
                <span>{r.emoji}</span>
                <span className="text-[11px] font-medium tabular-nums">{r.count}</span>
              </m.button>
            ))}

            {isChannel && !inThread && replyCount > 0 && onOpenThread && (
              <button
                type="button"
                onClick={() => onOpenThread(message)}
                className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-zinc-300 hover:text-white hover:border-white/25 active:opacity-90 flex items-center gap-1 transition-colors duration-150 tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                <span>
                  {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Mobile Touch Action Bottom Sheet */}
      <MobileBottomSheet
        isOpen={mobileSheetOpen}
        onClose={() => setMobileSheetOpen(false)}
      >
        <div className="p-3 space-y-2">
          <div className="flex items-center justify-around pb-2 border-b border-white/[0.06]">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onToggleReaction?.(message.id, emoji)
                  setMobileSheetOpen(false)
                }}
                className="h-10 w-10 rounded-full bg-[var(--bg-base)] active:scale-90 text-lg flex items-center justify-center"
              >
                {emoji}
              </button>
            ))}
          </div>

          {!inThread && onReplyMessage && (
            <button
              type="button"
              onClick={() => {
                setMobileSheetOpen(false)
                onReplyMessage(message)
              }}
              className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--text-normal)] active:bg-white/10 flex items-center gap-3"
            >
              <Reply className="h-4 w-4 text-[var(--text-muted)]" />
              <span>Reply</span>
            </button>
          )}

          {isChannel && !inThread && onOpenThread && (
            <button
              type="button"
              onClick={() => {
                setMobileSheetOpen(false)
                onOpenThread(message)
              }}
              className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--text-normal)] active:bg-white/10 flex items-center gap-3"
            >
              <MessageSquare className="h-4 w-4 text-[var(--text-muted)]" />
              <span>Reply in Thread</span>
            </button>
          )}

          {!inThread && onForwardMessage && (
            <button
              type="button"
              onClick={() => {
                setMobileSheetOpen(false)
                onForwardMessage(message)
              }}
              className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--text-normal)] active:bg-white/10 flex items-center gap-3"
            >
              <Forward className="h-4 w-4 text-[var(--text-muted)]" />
              <span>Forward</span>
            </button>
          )}

                  {!inThread && onTogglePin && (
            <button
              type="button"
              onClick={() => {
                setMobileSheetOpen(false)
                onTogglePin(message)
              }}
              className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--text-normal)] active:bg-white/10 flex items-center gap-3"
            >
              <Pin className="h-4 w-4 text-[var(--text-muted)]" />
              <span>{message.is_pinned ? 'Unpin Message' : 'Pin Message'}</span>
            </button>
          )}

          {message.text && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(message.text)
                setMobileSheetOpen(false)
              }}
              className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--text-normal)] active:bg-white/10 flex items-center gap-3"
            >
              <Copy className="h-4 w-4 text-[var(--text-muted)]" />
              <span>Copy Text</span>
            </button>
          )}

                    {isOwn && onEditMessage && (
            <button
              type="button"
              onClick={() => {
                setMobileSheetOpen(false)
                setEditText(message.text || '')
                setEditing(true)
              }}
              className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--text-normal)] active:bg-white/10 flex items-center gap-3"
            >
              <Pencil className="h-4 w-4 text-[var(--text-muted)]" />
              <span>Edit Message</span>
            </button>
          )}

                  {isOwn && onDeleteMessage && (
            <button
              type="button"
              onClick={() => {
                setMobileSheetOpen(false)
                onDeleteMessage(message)
              }}
              className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--danger)] active:bg-[var(--danger-hover)]/20 flex items-center gap-3"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete Message</span>
            </button>
          )}
        </div>
      </MobileBottomSheet>
    </m.div>
  )
}
