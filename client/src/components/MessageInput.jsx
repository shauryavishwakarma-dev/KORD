import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import {
  Send,
  Plus,
  Mic,
  X,
  FileText,
  Trash2,
  Loader2,
  Smile,
  BarChart3,
  Clock,
  Reply,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { classifyAttachmentType, formatDuration, formatFileSize } from '../lib/formatters'
import { useAuth } from '../context/AuthContext'
import { getMaxUploadBytes, getMaxUploadMb } from '../lib/pro'
import EmojiPicker from './EmojiPicker'

const SLASH_COMMANDS = [
  { cmd: '/poll', desc: 'Create an interactive poll' },
  { cmd: '/status', desc: 'Set custom status: /status <emoji> <text>' },
  { cmd: '/dnd', desc: 'Switch presence to Do Not Disturb' },
  { cmd: '/online', desc: 'Switch presence to Online' },
  { cmd: '/idle', desc: 'Switch presence to Idle' },
  { cmd: '/invisible', desc: 'Switch presence to Invisible' },
  { cmd: '/shrug', desc: 'Append ¯\\_(ツ)_/¯' },
  { cmd: '/code', desc: 'Wrap message in a code block' },
]

export default function MessageInput({
  currentUserId,
  draftKey = '',
  replyingTo = null,
  replyingToName = '',
  onCancelReply,
  slowmodeSeconds = 0,
  onOpenPollModal,
  onSlashCommand,
  onDraftChange,
  onSend,
  onTyping,
  onEditLastMessage,
  disabled,
  placeholder = 'Type a message...',
  mentionCandidates = [],
  droppedFile = null,
  onClearDroppedFile,
}) {
  const { profile } = useAuth()
  const maxFileBytes = getMaxUploadBytes(profile)
  const maxFileMb = getMaxUploadMb(profile)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [attachedFile, setAttachedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [uploadError, setUploadError] = useState('')
  const [cooldownLeft, setCooldownLeft] = useState(0)

  const [recording, setRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])
  const recordTimerRef = useRef(null)
  const streamRef = useRef(null)
  const cancelRecordingRef = useRef(false)

  const lastTypingEmitRef = useRef(0)
  const inputRef = useRef(null)
  const fileInputRef = useRef(null)
  const smileBtnRef = useRef(null)
  const [emojiOpen, setEmojiOpen] = useState(false)

  // Load saved draft when draftKey changes
  useEffect(() => {
    if (!draftKey) return
    try {
      const saved = localStorage.getItem(`whatschat_draft_${draftKey}`) || ''
      setText(saved)
    } catch {
      // ignore
    }
  }, [draftKey])

  // Slowmode countdown timer
  useEffect(() => {
    if (cooldownLeft <= 0) return
    const t = setInterval(() => {
      setCooldownLeft((c) => Math.max(0, c - 1))
    }, 1000)
    return () => clearInterval(t)
  }, [cooldownLeft])

  const persistDraft = (val) => {
    if (!draftKey) return
    try {
      if (val.trim()) {
        localStorage.setItem(`whatschat_draft_${draftKey}`, val)
      } else {
        localStorage.removeItem(`whatschat_draft_${draftKey}`)
      }
      onDraftChange?.()
    } catch {
      // ignore
    }
  }

  const handleSelectFile = (file) => {
    if (!file) return
    setUploadError('')
    if (file.size > maxFileBytes) {
      setUploadError(`File exceeds ${maxFileMb} MB limit.`)
      return
    }
    setAttachedFile(file)
    if (classifyAttachmentType(file.type, file.name) === 'image') {
      setPreviewUrl(URL.createObjectURL(file))
    } else {
      setPreviewUrl(null)
    }
  }

  useEffect(() => {
    if (droppedFile) {
      handleSelectFile(droppedFile)
      onClearDroppedFile?.()
    }
  }, [droppedFile, onClearDroppedFile])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current)
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const clearAttachment = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setAttachedFile(null)
    setUploadError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleInsertEmoji = (emoji) => {
    const input = inputRef.current
    if (!input) {
      const next = text + emoji
      setText(next)
      persistDraft(next)
      return
    }
    const start = input.selectionStart ?? text.length
    const end = input.selectionEnd ?? text.length
    const nextText = text.slice(0, start) + emoji + text.slice(end)
    setText(nextText)
    persistDraft(nextText)
    requestAnimationFrame(() => {
      input.focus()
      const pos = start + emoji.length
      input.setSelectionRange(pos, pos)
    })
  }

  const mentionMatch = useMemo(() => {
    const match = text.match(/(?:^|\s)@([a-zA-Z0-9_.-]*)$/)
    return match ? match[1].toLowerCase() : null
  }, [text])

  const filteredMentions = useMemo(() => {
    if (mentionMatch === null || mentionCandidates.length === 0) return []
    return mentionCandidates
      .filter((m) => m.username?.toLowerCase().includes(mentionMatch))
      .slice(0, 6)
  }, [mentionMatch, mentionCandidates])

  const slashMatch = useMemo(() => {
    if (!text.startsWith('/') || text.includes(' ')) return null
    return text.toLowerCase()
  }, [text])

  const filteredCommands = useMemo(() => {
    if (slashMatch === null) return []
    return SLASH_COMMANDS.filter((c) => c.cmd.startsWith(slashMatch))
  }, [slashMatch])

  const insertMention = (username) => {
    const updated = text.replace(/@([a-zA-Z0-9_.-]*)$/, `@${username} `)
    setText(updated)
    persistDraft(updated)
    setSelectedIndex(0)
    inputRef.current?.focus()
  }

  const handleChange = (e) => {
    const val = e.target.value
    setText(val)
    persistDraft(val)
    setSelectedIndex(0)
    if (inputRef.current) {
      inputRef.current.style.height = 'auto'
      inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 128)}px`
    }

    if (onTyping && val.trim().length > 0) {
      const now = Date.now()
      if (now - lastTypingEmitRef.current > 800) {
        lastTypingEmitRef.current = now
        onTyping(true)
      }
    } else if (onTyping && val.trim().length === 0) {
      onTyping(false)
    }
  }

  const uploadToStorage = async (blobOrFile, storagePath, contentType) => {
    const { error } = await supabase.storage
      .from('chat-attachments')
      .upload(storagePath, blobOrFile, {
        contentType: contentType || 'application/octet-stream',
        upsert: false,
      })
    if (error) throw error
    const { data } = supabase.storage.from('chat-attachments').getPublicUrl(storagePath)
    return data.publicUrl
  }

  const submitMessage = async () => {
    const trimmed = text.trim()
    if ((!trimmed && !attachedFile) || sending || disabled || cooldownLeft > 0) return

    // Handle Slash Commands
    if (trimmed.startsWith('/') && !attachedFile) {
      const [cmd, ...rest] = trimmed.split(/\s+/)
      const argText = rest.join(' ')
      if (cmd === '/poll') {
        setText('')
        persistDraft('')
        onOpenPollModal?.()
        return
      }
      if (['/dnd', '/online', '/idle', '/invisible', '/status'].includes(cmd)) {
        setText('')
        persistDraft('')
        await onSlashCommand?.(cmd, argText)
        return
      }
      if (cmd === '/shrug') {
        const finalMsg = argText ? `${argText} ¯\\_(ツ)_/¯` : '¯\\_(ツ)_/¯'
        setText('')
        persistDraft('')
        await onSend({ text: finalMsg, reply_to_id: replyingTo?.id || null })
        onCancelReply?.()
        return
      }
      if (cmd === '/code') {
        const finalMsg = `\`\`\`\n${argText || 'code'}\n\`\`\``
        setText('')
        persistDraft('')
        await onSend({ text: finalMsg, reply_to_id: replyingTo?.id || null })
        onCancelReply?.()
        return
      }
    }

    setSending(true)
    setUploadError('')
    if (onTyping) onTyping(false)

    try {
      let attachmentPayload = {}
      if (attachedFile && currentUserId) {
        const safeName = attachedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const path = `${currentUserId}/${Date.now()}_${safeName}`
        const publicUrl = await uploadToStorage(attachedFile, path, attachedFile.type)
        attachmentPayload = {
          attachment_url: publicUrl,
          attachment_name: attachedFile.name,
          attachment_type: classifyAttachmentType(attachedFile.type, attachedFile.name),
          attachment_size: attachedFile.size,
        }
      }

      await onSend({
        text: trimmed,
        reply_to_id: replyingTo?.id || null,
        ...attachmentPayload,
      })

      setText('')
      persistDraft('')
      if (inputRef.current) inputRef.current.style.height = 'auto'
      clearAttachment()
      onCancelReply?.()
      if (slowmodeSeconds > 0) setCooldownLeft(slowmodeSeconds)
    } catch (err) {
      setUploadError(err?.message || 'Failed to send message.')
    } finally {
      setSending(false)
    }
  }

  const startRecording = async () => {
    if (recording || sending || disabled || cooldownLeft > 0) return
    setUploadError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : ''
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)

      audioChunksRef.current = []
      cancelRecordingRef.current = false

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data)
      }

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        streamRef.current = null
        if (recordTimerRef.current) {
          clearInterval(recordTimerRef.current)
          recordTimerRef.current = null
        }

        if (cancelRecordingRef.current) {
          setRecording(false)
          setRecordSeconds(0)
          return
        }

        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        if (blob.size === 0) {
          setRecording(false)
          setRecordSeconds(0)
          return
        }

        setSending(true)
        try {
          const path = `${currentUserId}/${Date.now()}_voice.webm`
          const publicUrl = await uploadToStorage(blob, path, 'audio/webm')
          await onSend({
            text: '',
            reply_to_id: replyingTo?.id || null,
            attachment_url: publicUrl,
            attachment_name: 'Voice Note',
            attachment_type: 'audio',
            attachment_size: blob.size,
          })
          onCancelReply?.()
          if (slowmodeSeconds > 0) setCooldownLeft(slowmodeSeconds)
        } catch (err) {
          setUploadError(err?.message || 'Failed to upload voice note.')
        } finally {
          setSending(false)
          setRecording(false)
          setRecordSeconds(0)
        }
      }

      mediaRecorderRef.current = recorder
      recorder.start()
      setRecording(true)
      setRecordSeconds(0)
      recordTimerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000)
    } catch {
      setUploadError('Microphone permission denied or unavailable.')
    }
  }

  const cancelRecording = () => {
    cancelRecordingRef.current = true
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    } else {
      setRecording(false)
      setRecordSeconds(0)
    }
  }

  const sendRecording = () => {
    cancelRecordingRef.current = false
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowUp' && !text.trim() && !attachedFile && onEditLastMessage) {
      e.preventDefault()
      onEditLastMessage()
      return
    }

    if (filteredCommands.length > 0) {
      if (e.key === 'Tab') {
        e.preventDefault()
        setText(`${filteredCommands[0].cmd} `)
        return
      }
    }

    if (filteredMentions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev + 1) % filteredMentions.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev - 1 + filteredMentions.length) % filteredMentions.length)
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        const picked = filteredMentions[selectedIndex] || filteredMentions[0]
        if (picked) insertMention(picked.username)
        return
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submitMessage()
    }
  }

  const handlePaste = (e) => {
    const items = e.clipboardData?.items
    if (!items) return
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile()
        if (file) {
          e.preventDefault()
          handleSelectFile(file)
          break
        }
      }
    }
  }

  return (
    <div className="px-2.5 md:px-4 pt-2 md:pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:pb-4 bg-[var(--bg-surface)] md:bg-[var(--bg-canvas)] border-t border-white/[0.04] md:border-t-0">
      <div className="relative rounded-[20px] md:rounded-[8px] bg-[var(--surface-input)]">
        {/* Slash Commands Autocomplete */}
        {filteredCommands.length > 0 && (
          <div className="absolute bottom-full left-0 mb-2 w-72 max-w-[calc(100vw-2rem)] obsidian-elevated rounded-xl overflow-hidden z-30 shadow-2xl">
            <div className="px-3 py-1.5 border-b border-white/[0.06] text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Slash Commands
            </div>
            <ul className="py-1">
              {filteredCommands.map((c) => (
                <li key={c.cmd}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      if (c.cmd === '/poll') {
                        setText('')
                        onOpenPollModal?.()
                      } else {
                        setText(`${c.cmd} `)
                        inputRef.current?.focus()
                      }
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-white/[0.06] flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-mono font-semibold text-white">{c.cmd}</span>
                    <span className="text-[11px] text-zinc-400 truncate">{c.desc}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* @Mention Autocomplete */}
        {filteredMentions.length > 0 && (
          <div className="absolute bottom-full left-2 sm:left-5 mb-2 w-64 max-w-[calc(100vw-2rem)] obsidian-elevated rounded-xl overflow-hidden z-30 shadow-2xl">
            <div className="px-3 py-1.5 border-b border-white/[0.06] text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Mention member
            </div>
            <ul className="max-h-48 overflow-y-auto py-1">
              {filteredMentions.map((member, idx) => (
                <li key={member.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      insertMention(member.username)
                    }}
                    className={`w-full px-3 py-2 flex items-center gap-2 text-left text-xs transition-colors ${
                      idx === selectedIndex ? 'bg-white/10 text-white' : 'text-zinc-300 hover:bg-white/[0.05]'
                    }`}
                  >
                    <span className="h-6 w-6 rounded-full bg-[#18181d] border border-white/10 text-[10px] font-bold uppercase flex items-center justify-center shrink-0">
                      {member.username?.slice(0, 2) || '?'}
                    </span>
                    <span className="font-medium truncate">@{member.username}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Replying Bar */}
        <AnimatePresence initial={false}>
          {replyingTo && (
            <m.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="px-4 py-2 border-b border-white/[0.06] flex items-center justify-between gap-2 text-xs text-zinc-300">
                <span className="flex items-center gap-2 truncate">
                  <Reply className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                  <span>
                    Replying to <strong>@{replyingToName || 'Member'}</strong>:{' '}
                    <span className="text-zinc-400">
                      {replyingTo.text || replyingTo.attachment_name || 'Attachment'}
                    </span>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onCancelReply}
                  className="text-zinc-400 hover:text-white shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {uploadError && <div className="px-4 pt-2 text-xs text-red-400">{uploadError}</div>}

        {/* Attachment Preview Bar */}
        <AnimatePresence initial={false}>
          {attachedFile && (
            <m.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16 }}
              className="overflow-hidden"
            >
              <div className="px-4 pt-3 pb-1 flex items-center justify-between gap-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] max-w-md">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={attachedFile.name}
                      className="h-10 w-10 rounded-lg object-cover border border-white/15 shrink-0"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-lg bg-zinc-800 border border-white/10 flex items-center justify-center text-zinc-300 shrink-0">
                      <FileText className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">{attachedFile.name}</p>
                    <p className="text-[11px] text-zinc-500">{formatFileSize(attachedFile.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={clearAttachment}
                    aria-label="Remove attachment"
                    className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {recording ? (
          <m.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="px-5 py-3.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 text-sm text-zinc-200">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse" />
              <div className="flex items-end gap-0.5 h-3.5">
                <span className="w-0.5 h-full bg-zinc-300 rounded-full origin-bottom eq-bar-1" />
                <span className="w-0.5 h-full bg-zinc-300 rounded-full origin-bottom eq-bar-2" />
                <span className="w-0.5 h-full bg-zinc-300 rounded-full origin-bottom eq-bar-3" />
                <span className="w-0.5 h-full bg-zinc-300 rounded-full origin-bottom eq-bar-2" />
              </div>
              <span className="font-mono text-xs tabular-nums">{formatDuration(recordSeconds)}</span>
              <span className="text-xs text-zinc-400">Recording voice note...</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cancelRecording}
                disabled={sending}
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs flex items-center gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={sendRecording}
                disabled={sending}
                className="px-3.5 py-2 rounded-md bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] text-xs font-medium flex items-center gap-1.5"
              >
                {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                <span>Send</span>
              </button>
            </div>
          </m.div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submitMessage()
            }}
            className="px-3 py-2.5 flex items-end gap-1.5"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,.pdf,.doc,.docx,.txt,.zip,.csv,.json"
              onChange={(e) => handleSelectFile(e.target.files?.[0])}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={sending || disabled}
              title={`Attach file or image (max ${maxFileMb} MB)`}
              aria-label="Attach file"
              className="h-8 w-8 rounded-full bg-white/10 text-zinc-300 hover:text-white hover:bg-white/20 flex items-center justify-center transition-colors shrink-0 mb-0.5"
            >
              <Plus className="h-4 w-4" />
            </button>

            {onOpenPollModal && (
              <button
                type="button"
                onClick={onOpenPollModal}
                disabled={sending || disabled}
                title="Create Poll (/poll)"
                aria-label="Create Poll"
                className="h-8 w-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors shrink-0 mb-0.5"
              >
                <BarChart3 className="h-4 w-4" />
              </button>
            )}

            <textarea
              ref={inputRef}
              rows={1}
              value={text}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              disabled={disabled || sending}
              placeholder={
                cooldownLeft > 0
                  ? `Slowmode active: wait ${cooldownLeft}s...`
                  : placeholder
              }
              className="flex-1 bg-transparent px-2 py-1.5 text-sm text-[var(--text-normal)] placeholder-[var(--text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] resize-none max-h-32 overflow-y-auto leading-relaxed"
            />

            {cooldownLeft > 0 && (
              <span className="mb-1.5 px-2 py-0.5 rounded bg-white/10 text-[11px] font-mono tabular-nums text-zinc-300 inline-flex items-center gap-1 shrink-0">
                <Clock className="h-3 w-3" />
                {cooldownLeft}s
              </span>
            )}

            <button
              ref={smileBtnRef}
              type="button"
              onClick={() => setEmojiOpen((o) => !o)}
              disabled={sending || disabled}
              title="Insert emoji"
              aria-label="Insert emoji"
              className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors shrink-0 mb-0.5 ${
                emojiOpen
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Smile className="h-4 w-4" />
            </button>

            <EmojiPicker
              isOpen={emojiOpen}
              anchorRef={smileBtnRef}
              placement="top"
              onSelect={handleInsertEmoji}
              onClose={() => setEmojiOpen(false)}
            />

            {!text.trim() && !attachedFile ? (
              <button
                type="button"
                onClick={startRecording}
                disabled={sending || disabled || cooldownLeft > 0}
                title="Record voice note"
                aria-label="Record voice note"
                className="h-8 w-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors shrink-0 mb-0.5"
              >
                <Mic className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={(!text.trim() && !attachedFile) || sending || disabled || cooldownLeft > 0}
                aria-label="Send message"
                className="h-8 w-8 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-colors shrink-0 mb-0.5 shadow-sm"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  )
}
