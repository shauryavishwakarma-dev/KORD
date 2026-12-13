import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  MessageSquare,
  Hash,
  Lock,
  Users,
  Pin,
  Search,
  Upload,
  X,
  Download,
  Phone,
  Video,
  Headphones,
  ArrowDown,
  Loader2,
  PanelLeft,
  SlidersHorizontal,
  ArrowLeft,
  UserMinus,
} from 'lucide-react'
import MessageBubble from './MessageBubble'
import MessageInput from './MessageInput'
import PollCard from './PollCard'
import ChannelBookmarksBar from './ChannelBookmarksBar'
import { MessageListSkeleton } from './SkeletonLoaders'
import { useCall } from '../context/CallContext'
import { useHuddle } from '../context/HuddleContext'
import { useTheme } from '../context/ThemeContext'
import { formatDateDivider, formatRelativeTime } from '../lib/formatters'

function TypingWaveBubble({ username }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      className="flex items-center gap-2 px-4 py-1.5 text-xs text-zinc-400"
    >
      <div className="flex items-center gap-1">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
            transition={{
              duration: 0.9,
              repeat: Infinity,
              delay: i * 0.15,
              ease: 'easeInOut',
            }}
            className="h-1.5 w-1.5 rounded-full bg-zinc-300"
          />
        ))}
      </div>
      <span>
        <strong className="text-zinc-200 font-medium">{username}</strong> is typing...
      </span>
    </motion.div>
  )
}

export default function ChatWindow({
  currentUserId,
  activeTarget,
  messages,
  loadingMessages,
  loadingOlder,
  hasMoreMessages,
  onLoadOlder,
  isFriendOnline,
  isFriendTyping,
  profilesById,
  reactionsByMessageId,
  replyCountsByMessageId,
  mentionCandidates,
  memberCount,
  showMemberList,
  onToggleMemberList,
  roleColorsByUserId = {},
  polls = [],
  pollVotesByPollId = {},
  bookmarks = [],
  onOpenProfile,
  onSendMessage,
  onRetryMessage,
  onTyping,
  onToggleReaction,
  onOpenThread,
  onTogglePin,
  onEditMessage,
  onDeleteMessage,
  onForwardMessage,
  onOpenPollModal,
  onTogglePollVote,
  onAddBookmark,
  onDeleteBookmark,
  onOpenServerSettings,
  onLeaveOrDeleteGroup,
  onRemoveFriend,
  onMessageContextMenu,
  onSlashCommand,
  onDraftChange,
  onOpenSearch,
  onToggleSidebar,
  onMobileBack,
}) {
  const { chatLayout } = useTheme()
  const { startCall } = useCall()
  const {
    activeHuddlesByConvId,
    currentHuddle,
    participants: huddleParticipants,
    joinHuddle,
    leaveHuddle,
  } = useHuddle()

  const scrollContainerRef = useRef(null)
  const messagesEndRef = useRef(null)
  const swipeStartRef = useRef(null)
  const isAtBottomRef = useRef(true)
  const prevMsgCountRef = useRef(0)
  const prevTargetKeyRef = useRef('')

  const [pinsOpen, setPinsOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [droppedFile, setDroppedFile] = useState(null)
  const [lightboxMsg, setLightboxMsg] = useState(null)
  const [showNewMessagesPill, setShowNewMessagesPill] = useState(false)
  const [forceEditMessageId, setForceEditMessageId] = useState(null)
  const [replyingTo, setReplyingTo] = useState(null)
  const [highlightedId, setHighlightedId] = useState(null)

  const targetKey = activeTarget
    ? activeTarget.kind === 'dm'
      ? `dm:${activeTarget.friend.id}`
      : `conv:${activeTarget.conversation.id}`
    : ''

  useEffect(() => {
    setPinsOpen(false)
    setLightboxMsg(null)
    setShowNewMessagesPill(false)
    setForceEditMessageId(null)
    setReplyingTo(null)
    isAtBottomRef.current = true
    prevMsgCountRef.current = 0
  }, [targetKey])

  const handleJumpToMessage = (msgId) => {
    const el = document.getElementById(`msg-${msgId}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlightedId(msgId)
    setTimeout(() => setHighlightedId(null), 1600)
  }

  const visibleMessages = useMemo(() => {
    const now = Date.now()
    return messages.filter((m) => !m.expires_at || new Date(m.expires_at).getTime() > now)
  }, [messages])

  const messagesById = useMemo(() => {
    const map = {}
    for (const m of visibleMessages) map[m.id] = m
    return map
  }, [visibleMessages])

  const scrollToBottom = (behavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior })
    setShowNewMessagesPill(false)
    isAtBottomRef.current = true
  }

  useEffect(() => {
    if (loadingMessages) return
    const isNewChat = prevTargetKeyRef.current !== targetKey
    if (isNewChat) {
      prevTargetKeyRef.current = targetKey
      prevMsgCountRef.current = messages.length
      requestAnimationFrame(() => scrollToBottom('auto'))
      return
    }

    if (messages.length > prevMsgCountRef.current) {
      if (isAtBottomRef.current) {
        scrollToBottom('smooth')
      } else {
        setShowNewMessagesPill(true)
      }
    }
    prevMsgCountRef.current = messages.length
  }, [messages.length, loadingMessages, targetKey])

  const handleScroll = async () => {
    const el = scrollContainerRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const atBottom = distanceFromBottom < 80
    isAtBottomRef.current = atBottom
    if (atBottom) setShowNewMessagesPill(false)

    if (el.scrollTop < 60 && hasMoreMessages && !loadingOlder && onLoadOlder) {
      const prevScrollHeight = el.scrollHeight
      await onLoadOlder()
      requestAnimationFrame(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop =
            scrollContainerRef.current.scrollHeight - prevScrollHeight
        }
      })
    }
  }

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.is_pinned),
    [messages]
  )

  if (!activeTarget) {
    return (
      <main className="flex-1 h-full bg-[var(--bg-canvas)] obsidian-dot-grid obsidian-spotlight flex flex-col items-center justify-center p-8 text-center relative">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle sidebar"
            className="md:hidden absolute top-4 left-4 p-2 rounded-xl bg-[#121216] border border-white/[0.07] text-zinc-400 hover:text-white"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
        )}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          className="flex flex-col items-center"
        >
          <div className="h-14 w-14 rounded-2xl obsidian-elevated flex items-center justify-center text-zinc-300 mb-4">
            <MessageSquare className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold tracking-tight text-white">Kord</h2>
          <p className="text-sm text-zinc-500 mt-1.5 max-w-sm">
            Select a friend, group, or community channel to start messaging in real time.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={onOpenSearch}
              className="px-3 py-1.5 rounded-xl bg-[#121216] border border-white/[0.07] text-xs text-zinc-300 hover:text-white hover:border-white/20 flex items-center gap-1.5 transition-colors"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-[#08080a] border border-white/[0.08] text-[10px] font-mono">
                Ctrl+K
              </kbd>
              <span>Search</span>
            </motion.button>
            <span className="px-3 py-1.5 rounded-xl bg-[#121216] border border-white/[0.07] text-xs text-zinc-400 flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-[#08080a] border border-white/[0.08] text-[10px] font-mono">
                Enter
              </kbd>
              <span>Send</span>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-[#121216] border border-white/[0.07] text-xs text-zinc-400 flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-[#08080a] border border-white/[0.08] text-[10px] font-mono">
                Ctrl+V
              </kbd>
              <span>Paste Image</span>
            </span>
          </div>
        </motion.div>
      </main>
    )
  }

  const isDM = activeTarget.kind === 'dm'
  const friend = isDM ? activeTarget.friend : null
  const conversation = !isDM ? activeTarget.conversation : null

  return (
    <main
      className="flex-1 h-full bg-[var(--bg-canvas)] flex flex-col min-w-0 relative"
      onTouchStart={(e) => {
        const t = e.touches?.[0]
        if (t && t.clientX < 40) {
          swipeStartRef.current = { x: t.clientX, y: t.clientY }
        } else {
          swipeStartRef.current = null
        }
      }}
      onTouchEnd={(e) => {
        if (!swipeStartRef.current || !onMobileBack) return
        const t = e.changedTouches?.[0]
        if (!t) return
        const dx = t.clientX - swipeStartRef.current.x
        const dy = Math.abs(t.clientY - swipeStartRef.current.y)
        swipeStartRef.current = null
        if (dx > 70 && dy < 50) {
          onMobileBack()
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        if (!dragging) setDragging(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return
        setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const file = e.dataTransfer?.files?.[0]
        if (file) setDroppedFile(file)
      }}
    >
      {/* Drag-and-drop overlay */}
      <AnimatePresence>
        {dragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 bg-black/80 backdrop-blur-xl border-2 border-dashed border-white/25 m-3 rounded-2xl flex flex-col items-center justify-center gap-2 pointer-events-none"
          >
            <Upload className="h-8 w-8 text-white" />
            <p className="text-sm font-medium text-white">Drop file to attach</p>
            <p className="text-xs text-zinc-400">Images or documents up to 25 MB</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header (h-12 single-row) */}
      <header className="h-12 shrink-0 px-4 bg-[var(--bg-canvas)] discord-header-shadow flex items-center justify-between gap-3 z-10">
        <div className="flex items-center gap-2.5 min-w-0">
          {onMobileBack ? (
            <button
              type="button"
              onClick={onMobileBack}
              aria-label="Back"
              className="md:hidden p-1.5 -ml-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-bright)]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                aria-label="Toggle sidebar"
                className="md:hidden p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            )
          )}

          {isDM ? (
            <>
              <div className="relative h-6 w-6 rounded-full bg-[#18181d] border border-white/10 text-zinc-200 flex items-center justify-center text-[10px] font-semibold uppercase shrink-0">
                {friend.avatar ? (
                  <img
                    src={friend.avatar}
                    alt={friend.username}
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  friend.username?.slice(0, 2) || '?'
                )}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--bg-canvas)] ${
                    isFriendOnline ? 'bg-[#23A55A]' : 'bg-[var(--text-muted)]'
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={() => onOpenProfile?.(friend)}
                className="text-sm font-semibold text-white hover:underline truncate"
              >
                {friend.username}
              </button>
              <span className="hidden sm:inline text-xs text-zinc-500 truncate">
                {isFriendTyping
                  ? 'typing...'
                  : isFriendOnline
                  ? friend.status_text
                    ? `${friend.status_emoji || ''} ${friend.status_text}`
                    : 'Online'
                  : friend.last_seen_at
                  ? `Last seen ${formatRelativeTime(friend.last_seen_at)}`
                  : 'Offline'}
              </span>
            </>
          ) : (
            <>
              <span className="text-zinc-400 shrink-0">
                {conversation.type === 'group' ? (
                  <Users className="h-4.5 w-4.5" />
                ) : conversation.is_private ? (
                  <Lock className="h-4.5 w-4.5" />
                ) : (
                  <Hash className="h-4.5 w-4.5" />
                )}
              </span>
              <h2 className="text-sm font-semibold text-white truncate">
                {conversation.name}
              </h2>
              {conversation.description && (
                <>
                  <span className="hidden sm:inline h-4 w-px bg-white/10 shrink-0" />
                  <p className="hidden sm:block text-xs text-zinc-400 truncate">
                    {conversation.description}
                  </p>
                </>
              )}
            </>
          )}
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {isDM && (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => startCall(friend, 'voice')}
                title="Voice Call"
                aria-label="Voice Call"
                className="p-2 rounded-lg bg-[#141418] border border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20 transition-colors"
              >
                <Phone className="h-3.5 w-3.5" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => startCall(friend, 'video')}
                title="Video Call"
                aria-label="Video Call"
                className="p-2 rounded-lg bg-[#141418] border border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20 transition-colors"
              >
                <Video className="h-3.5 w-3.5" />
              </motion.button>
              {onRemoveFriend && (
                <button
                  type="button"
                  onClick={() => onRemoveFriend(friend)}
                  title="Remove Friend"
                  aria-label="Remove Friend"
                  className="p-2 rounded-[4px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[#F23F43] hover:border-[#F23F43]/40 transition-colors"
                >
                  <UserMinus className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          )}

          {!isDM && (
            <>
              {(() => {
                const inThisHuddle = currentHuddle?.conversation?.id === conversation.id
                const isActiveHuddle =
                  Boolean(activeHuddlesByConvId[conversation.id]) || inThisHuddle
                return (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() =>
                      inThisHuddle ? leaveHuddle() : joinHuddle(conversation)
                    }
                    title={inThisHuddle ? 'Leave Huddle' : 'Join Huddle'}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-colors ${
                      inThisHuddle
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                        : isActiveHuddle
                        ? 'bg-[#141418] border-emerald-700/60 text-emerald-400 hover:bg-zinc-800'
                        : 'bg-[#141418] border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {isActiveHuddle ? (
                      <div className="flex items-end gap-0.5 h-3">
                        <span className="w-0.5 h-full bg-emerald-400 rounded-full origin-bottom eq-bar-1" />
                        <span className="w-0.5 h-full bg-emerald-400 rounded-full origin-bottom eq-bar-2" />
                        <span className="w-0.5 h-full bg-emerald-400 rounded-full origin-bottom eq-bar-3" />
                      </div>
                    ) : (
                      <Headphones className="h-3.5 w-3.5" />
                    )}
                    <span className="tabular-nums">
                      {inThisHuddle
                        ? `Huddle (${huddleParticipants.length})`
                        : isActiveHuddle
                        ? 'Join Huddle'
                        : 'Huddle'}
                    </span>
                  </motion.button>
                )
              })()}

              <div className="relative">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setPinsOpen((p) => !p)}
                  title="Pinned messages"
                  className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-colors tabular-nums ${
                    pinsOpen
                      ? 'bg-white/15 border-white/25 text-white'
                      : 'bg-[#141418] border-white/[0.08] text-zinc-400 hover:text-white'
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                  <span>{pinnedMessages.length}</span>
                </motion.button>

                <AnimatePresence>
                  {pinsOpen && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -4 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute right-0 mt-2 w-80 obsidian-elevated rounded-2xl backdrop-blur-xl z-30 overflow-hidden"
                    >
                      <div className="px-4 py-2.5 border-b border-white/[0.08] text-xs font-semibold text-white">
                        Pinned Messages
                      </div>
                      <div className="max-h-72 overflow-y-auto p-3 space-y-2">
                        {pinnedMessages.length === 0 ? (
                          <p className="text-xs text-zinc-500 py-4 text-center">
                            No pinned messages yet.
                          </p>
                        ) : (
                          pinnedMessages.map((pm) => (
                            <div
                              key={pm.id}
                              className="p-2.5 rounded-xl bg-[#0c0c0f] border border-white/[0.08] text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                                <span className="font-semibold">
                                  {profilesById[pm.sender_id]?.username || 'Member'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onTogglePin(pm)}
                                  className="text-zinc-500 hover:text-white"
                                >
                                  Unpin
                                </button>
                              </div>
                              <p className="text-zinc-200 break-words">
                                {pm.text || pm.attachment_name || 'Attachment'}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={onOpenSearch}
            title="Search (Ctrl+K)"
            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-zinc-400 hover:text-white text-xs flex items-center gap-1.5 transition-colors"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline text-[11px] font-mono">Ctrl+K</span>
          </motion.button>

          {!isDM && conversation?.type === 'group' && onLeaveOrDeleteGroup && (
            <button
              type="button"
              onClick={() => onLeaveOrDeleteGroup(conversation)}
              title={conversation.created_by === currentUserId ? 'Delete Group' : 'Leave Group'}
              className="px-2.5 py-1.5 rounded-[4px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[#F23F43] hover:bg-[#DA373C] hover:text-white text-xs font-medium transition-colors"
            >
              {conversation.created_by === currentUserId ? 'Delete Group' : 'Leave Group'}
            </button>
          )}

          {!isDM && onOpenServerSettings && (
            <button
              type="button"
              onClick={onOpenServerSettings}
              title="Channel Settings (Slowmode & Disappearing)"
              className="p-1.5 rounded-[4px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-bright)] transition-colors"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          )}

          {!isDM && onToggleMemberList && (
            <button
              type="button"
              onClick={onToggleMemberList}
              title={showMemberList ? 'Hide Member List' : 'Show Member List'}
              className={`flex p-1.5 rounded-[4px] border transition-colors ${
                showMemberList
                  ? 'bg-white/15 border-white/25 text-white'
                  : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-zinc-400 hover:text-white'
              }`}
            >
              <Users className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Channel Bookmarks Bar (Server Channels / Groups) */}
      {!isDM && (
        <ChannelBookmarksBar
          bookmarks={bookmarks}
          onAddBookmark={onAddBookmark}
          onDeleteBookmark={onDeleteBookmark}
        />
      )}

      {/* Messages */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-4 bg-[var(--bg-canvas)] relative"
      >
        <div className="min-h-full flex flex-col">
        {hasMoreMessages && !loadingMessages && (
          <div className="flex justify-center pb-3">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={handleScroll}
              className="px-3 py-1 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.06] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-bright)] flex items-center gap-1.5"
            >
              {loadingOlder && <Loader2 className="h-3 w-3 animate-spin" />}
              <span>{loadingOlder ? 'Loading older...' : 'Load older messages'}</span>
            </button>
          </div>
        )}

        {loadingMessages ? (
          <MessageListSkeleton />
        ) : messages.length === 0 ? (
          <div className="mt-auto px-2 pb-4 pt-8">
            {isDM ? (
              <div className="space-y-2">
                <div className="h-20 w-20 rounded-full bg-[var(--bg-base)] overflow-hidden flex items-center justify-center text-2xl font-bold text-[var(--text-bright)]">
                  {friend.avatar ? (
                    <img src={friend.avatar} alt={friend.username} className="h-full w-full object-cover" />
                  ) : (
                    friend.username?.slice(0, 2).toUpperCase() || '?'
                  )}
                </div>
                <h3 className="text-2xl font-bold text-[var(--text-bright)]">{friend.username}</h3>
                <p className="text-sm text-[var(--text-muted)]">
                  This is the beginning of your direct message history with{' '}
                  <strong className="text-[var(--text-normal)]">@{friend.username}</strong>.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="h-[68px] w-[68px] rounded-full bg-[#41434A] flex items-center justify-center text-[var(--text-bright)]">
                  <Hash className="h-10 w-10" />
                </div>
                <h3 className="text-2xl font-bold text-[var(--text-bright)]">
                  Welcome to {conversation.type === 'channel' ? `#${conversation.name}` : conversation.name}!
                </h3>
                <p className="text-sm text-[var(--text-muted)]">
                  This is the start of the{' '}
                  {conversation.type === 'channel' ? `#${conversation.name}` : conversation.name}{' '}
                  {conversation.type === 'channel' ? 'channel' : 'group'}.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col">
            {visibleMessages.map((msg, idx) => {
              const prev = idx > 0 ? visibleMessages[idx - 1] : null
              const prevDay = prev ? new Date(prev.created_at).toDateString() : null
              const currDay = new Date(msg.created_at).toDateString()
              const showDateDivider = !prev || prevDay !== currDay

              const within5Min =
                prev &&
                new Date(msg.created_at).getTime() - new Date(prev.created_at).getTime() <
                  5 * 60 * 1000
              const isGroupedWithPrev = Boolean(
                !showDateDivider && prev && prev.sender_id === msg.sender_id && within5Min
              )
              const replyMsg = msg.reply_to_id ? messagesById[msg.reply_to_id] : null

              return (
                <div key={msg.id} className="flex flex-col">
                  {showDateDivider && (
                    <div className="sticky top-2 z-10 flex justify-center my-3 pointer-events-none">
                      <span className="px-3 py-1 rounded-full bg-[#121216]/90 backdrop-blur-md border border-white/[0.07] text-[10px] font-medium text-zinc-400 shadow-sm">
                        {formatDateDivider(msg.created_at)}
                      </span>
                    </div>
                  )}
                  <MessageBubble
                    message={msg}
                    isOwn={msg.sender_id === currentUserId}
                    currentUserId={currentUserId}
                    isChannel={!isDM}
                    isGroupedWithPrev={isGroupedWithPrev}
                    isFirstMessage={idx === 0}
                    chatLayout={chatLayout}
                    isHighlighted={highlightedId === msg.id}
                    replyToMessage={replyMsg}
                    replyToSenderName={
                      replyMsg ? profilesById[replyMsg.sender_id]?.username : ''
                    }
                    forceEditMessageId={forceEditMessageId}
                    onClearForceEdit={() => setForceEditMessageId(null)}
                    senderProfile={profilesById[msg.sender_id]}
                    senderName={profilesById[msg.sender_id]?.username}
                    roleColor={roleColorsByUserId[msg.sender_id]}
                    reactions={reactionsByMessageId[msg.id] || []}
                    replyCount={replyCountsByMessageId[msg.id] || 0}
                    onToggleReaction={onToggleReaction}
                    onOpenThread={!isDM ? onOpenThread : undefined}
                    onTogglePin={!isDM ? onTogglePin : undefined}
                    onEditMessage={!isDM ? onEditMessage : undefined}
                    onDeleteMessage={!isDM ? onDeleteMessage : undefined}
                    onRetryMessage={onRetryMessage}
                    onReplyMessage={(m) => setReplyingTo(m)}
                    onForwardMessage={onForwardMessage}
                    onJumpToMessage={handleJumpToMessage}
                    onOpenImage={(m) => setLightboxMsg(m)}
                    onOpenProfile={onOpenProfile}
                    onContextMenu={onMessageContextMenu}
                  />
                </div>
              )
            })}

            {/* Inline Polls */}
            {polls.map((poll) => (
              <PollCard
                key={poll.id}
                poll={poll}
                votes={pollVotesByPollId[poll.id] || []}
                currentUserId={currentUserId}
                creatorName={profilesById[poll.creator_id]?.username}
                onToggleVote={onTogglePollVote}
              />
            ))}

            <AnimatePresence>
              {isFriendTyping && <TypingWaveBubble username={friend?.username} />}
            </AnimatePresence>
          </div>
        )}
        <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Floating "New messages ↓" pill */}
      <AnimatePresence>
        {showNewMessagesPill && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            onClick={() => scrollToBottom('smooth')}
            className="absolute bottom-20 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-white text-black text-xs font-semibold shadow-2xl flex items-center gap-1.5 hover:bg-zinc-200"
          >
            <span>New messages</span>
            <ArrowDown className="h-3.5 w-3.5" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Input */}
      <MessageInput
        currentUserId={currentUserId}
        draftKey={targetKey}
        replyingTo={replyingTo}
        replyingToName={
          replyingTo ? profilesById[replyingTo.sender_id]?.username : ''
        }
        onCancelReply={() => setReplyingTo(null)}
        slowmodeSeconds={!isDM ? conversation?.slowmode_seconds || 0 : 0}
        onOpenPollModal={onOpenPollModal}
        onSlashCommand={onSlashCommand}
        onDraftChange={onDraftChange}
        onSend={onSendMessage}
        onTyping={isDM ? onTyping : undefined}
        onEditLastMessage={
          !isDM
            ? () => {
                const lastOwn = [...visibleMessages]
                  .reverse()
                  .find((m) => m.sender_id === currentUserId && m.text)
                if (lastOwn) setForceEditMessageId(lastOwn.id)
              }
            : undefined
        }
        placeholder={
          isDM
            ? `Message @${friend.username}`
            : `Message #${conversation.name} (type / for commands)`
        }
        mentionCandidates={mentionCandidates}
        droppedFile={droppedFile}
        onClearDroppedFile={() => setDroppedFile(null)}
      />

      {/* Image Lightbox Modal */}
      <AnimatePresence>
        {lightboxMsg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center p-6"
            onClick={() => setLightboxMsg(null)}
          >
            <div
              className="w-full max-w-4xl flex items-center justify-between mb-3"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-xs text-zinc-300 truncate">
                {lightboxMsg.attachment_name || 'Image'}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={lightboxMsg.attachment_url}
                  download={lightboxMsg.attachment_name || 'image'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-[#111115] border border-white/15 text-xs text-white hover:bg-zinc-800 flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxMsg(null)}
                  className="p-1.5 rounded-lg bg-[#111115] border border-white/15 text-zinc-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <motion.img
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              src={lightboxMsg.attachment_url}
              alt={lightboxMsg.attachment_name || 'Preview'}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82vh] max-w-full rounded-xl object-contain border border-white/10 shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
