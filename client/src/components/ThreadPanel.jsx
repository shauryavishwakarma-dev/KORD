import { useEffect, useRef } from 'react'
import { m } from 'framer-motion'
import { X, MessageSquare } from 'lucide-react'
import MessageBubble from './MessageBubble'
import MessageInput from './MessageInput'

export default function ThreadPanel({
  parentMessage,
  replies,
  currentUserId,
  profilesById,
  reactionsByMessageId,
  mentionCandidates,
  onClose,
  onSendReply,
  onToggleReaction,
  onEditMessage,
  onDeleteMessage,
}) {
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [replies.length, parentMessage?.id])

  if (!parentMessage) return null

  return (
    <>
      <div
        onClick={onClose}
        className="md:hidden fixed inset-0 z-40 bg-black/60"
      />
      <m.aside
        initial={{ x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 40, opacity: 0 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className="fixed inset-y-0 right-0 z-50 w-[88%] max-w-[360px] md:static md:w-[340px] shrink-0 h-full bg-[var(--bg-sidebar)] border-l border-[var(--border-hairline)] flex flex-col"
      >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-white">Thread</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close thread"
          className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors duration-150 active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Parent + Replies */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#050507]/60">
        <div className="pb-3 border-b border-white/[0.08]">
          <MessageBubble
            message={parentMessage}
            isOwn={parentMessage.sender_id === currentUserId}
            currentUserId={currentUserId}
            isChannel
            inThread
            senderName={profilesById[parentMessage.sender_id]?.username}
            reactions={reactionsByMessageId[parentMessage.id] || []}
            onToggleReaction={onToggleReaction}
            onEditMessage={onEditMessage}
            onDeleteMessage={onDeleteMessage}
          />
        </div>

        <div className="text-[11px] font-medium text-zinc-500 tabular-nums">
          {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
        </div>

        <div className="flex flex-col">
          {replies.map((reply, idx) => {
            const prev = idx > 0 ? replies[idx - 1] : null
            return (
              <MessageBubble
                key={reply.id}
                message={reply}
                isOwn={reply.sender_id === currentUserId}
                currentUserId={currentUserId}
                isChannel
                inThread
                isGroupedWithPrev={Boolean(prev && prev.sender_id === reply.sender_id)}
                senderName={profilesById[reply.sender_id]?.username}
                reactions={reactionsByMessageId[reply.id] || []}
                onToggleReaction={onToggleReaction}
                onEditMessage={onEditMessage}
                onDeleteMessage={onDeleteMessage}
              />
            )
          })}
          <div ref={endRef} />
        </div>
      </div>

        <MessageInput
          currentUserId={currentUserId}
          onSend={(payload) => onSendReply(parentMessage.id, payload)}
          placeholder="Reply in thread..."
          mentionCandidates={mentionCandidates}
        />
      </m.aside>
    </>
  )
}
