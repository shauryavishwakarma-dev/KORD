import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, m } from 'framer-motion'
import {
  X,
  MessageSquare,
  Phone,
  Video,
  UserPlus,
  Check,
  MoreHorizontal,
  ExternalLink,
  Compass,
  BarChart3,
  Copy,
  Ban,
  Award,
  Gamepad2,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { usePreferences } from '../context/PreferencesContext'
import { useToast } from '../context/ToastContext'
import { brand } from '../config/brand'
import ProBadge from './icons/ProBadge'
import { isProUser } from '../lib/pro'
import DecoratedAvatar from './DecoratedAvatar'
import ProfileEffectOverlay from './ProfileEffectOverlay'
import ProfileFrameOverlay from './ProfileFrameOverlay'
import {
  COSMETIC_BADGES,
  getBannerStyle,
  getNameplateCssClass,
} from '../lib/cosmetics'

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function UserProfileModal({
  isOpen,
  member,
  isOnline,
  activity = null,
  isSelf,
  isFriend,
  isPending,
  currentUserId,
  friends = [],
  communities = [],
  onClose,
  onMessage,
  onVoiceCall,
  onVideoCall,
  onAddFriend,
  onSelectCommunity,
  onSelectUser,
}) {
  const titleId = useId()
  const dialogRef = useRef(null)
  const prevFocusRef = useRef(null)
  const { preferences } = usePreferences()
  const { toast } = useToast()

  const [tab, setTab] = useState('about') // 'about' | 'servers' | 'friends' | 'badges'
  const [note, setNote] = useState('')
  const [noteSaving, setNoteSaving] = useState(false)
  const [targetCosmetics, setTargetCosmetics] = useState([])
  const [mutualServers, setMutualServers] = useState([])
  const [mutualFriends, setMutualFriends] = useState([])
  const [moreOpen, setMoreOpen] = useState(false)
  const noteTimerRef = useRef(null)

  useEffect(() => {
    if (!isOpen || !member?.id) return
    setTab('about')
    setMoreOpen(false)

    // Load private note
    if (currentUserId && member.id !== currentUserId) {
      supabase
        .from('user_notes')
        .select('note')
        .eq('owner_id', currentUserId)
        .eq('target_user_id', member.id)
        .maybeSingle()
        .then(({ data }) => setNote(data?.note || ''))
    } else {
      setNote('')
    }

    // Load target user's unlocked cosmetics
    supabase
      .from('user_cosmetics')
      .select('cosmetic_id, cosmetic_type, unlocked_at')
      .eq('user_id', member.id)
      .then(({ data }) => setTargetCosmetics(data || []))

    // Load mutual servers
    if (currentUserId && communities.length > 0) {
      supabase
        .from('community_members')
        .select('community_id')
        .eq('user_id', member.id)
        .then(({ data }) => {
          const targetIds = new Set((data || []).map((r) => r.community_id))
          setMutualServers(communities.filter((c) => targetIds.has(c.id)))
        })
    } else {
      setMutualServers([])
    }

    // Load mutual friends
    if (currentUserId && member.id !== currentUserId && friends.length > 0) {
      supabase
        .from('friend_requests')
        .select('sender_id, receiver_id')
        .eq('status', 'accepted')
        .or(`sender_id.eq.${member.id},receiver_id.eq.${member.id}`)
        .then(({ data }) => {
          const targetFriendIds = new Set(
            (data || []).map((r) => (r.sender_id === member.id ? r.receiver_id : r.sender_id))
          )
          setMutualFriends(friends.filter((f) => targetFriendIds.has(f.id)))
        })
    } else {
      setMutualFriends([])
    }
  }, [isOpen, member?.id, currentUserId, communities, friends])

  // Focus trap + Escape + body scroll lock
  useEffect(() => {
    if (!isOpen) return
    prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose?.()
        return
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR))
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prevOverflow
      prevFocusRef.current?.focus?.({ preventScroll: true })
    }
  }, [isOpen, onClose])

  const handleNoteChange = (val) => {
    setNote(val)
    if (!currentUserId || !member?.id || member.id === currentUserId) return
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current)
    setNoteSaving(true)
    noteTimerRef.current = setTimeout(async () => {
      await supabase.from('user_notes').upsert(
        {
          owner_id: currentUserId,
          target_user_id: member.id,
          note: val,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'owner_id,target_user_id' }
      )
      setNoteSaving(false)
    }, 500)
  }

  if (!isOpen || !member) return null

  const earnedBadges = COSMETIC_BADGES.filter((b) =>
    targetCosmetics.some((c) => c.cosmetic_id === b.id)
  )
  const links = Array.isArray(member.custom_links) ? member.custom_links : []

  return createPortal(
    <AnimatePresence>
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[110] bg-black/75 flex items-center justify-center p-4"
      >
        <m.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.14 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-2xl rounded-[10px] bg-[var(--bg-elevated)] border border-white/10 shadow-2xl overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <ProfileEffectOverlay effectId={member.profile_effect} />
          <ProfileFrameOverlay frameId={member.profile_frame} />

          {/* Banner */}
          <div
            className="h-32 relative"
            style={getBannerStyle(member.equipped_banner, member.banner_color, member.banner_url)}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close full profile"
              className="absolute top-3 right-3 z-20 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="px-6 pb-6 relative z-20">
            {/* Avatar + Top Action Bar */}
            <div className="flex flex-wrap items-end justify-between gap-3 -mt-12 mb-4">
              <div className="relative">
                <DecoratedAvatar
                  src={member.avatar}
                  username={member.username}
                  decorationId={member.avatar_decoration || member.equipped_frame}
                  sizeClass="h-24 w-24"
                  textClass="text-2xl"
                  borderClass="border-[6px] border-[var(--bg-elevated)]"
                  isOnline={isOnline}
                  ringBgClass="ring-[var(--bg-elevated)]"
                  dotSizeClass="h-5 w-5"
                />
              </div>

              {!isSelf && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onMessage?.(member)
                      onClose?.()
                    }}
                    className="px-3.5 py-1.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Message</span>
                  </button>
                  {isFriend && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onVoiceCall?.(member)
                          onClose?.()
                        }}
                        aria-label="Start voice call"
                        className="p-2 rounded-[4px] bg-[var(--bg-base)] border border-white/10 text-[var(--text-normal)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onVideoCall?.(member)
                          onClose?.()
                        }}
                        aria-label="Start video call"
                        className="p-2 rounded-[4px] bg-[var(--bg-base)] border border-white/10 text-[var(--text-normal)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                  {!isFriend && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => onAddFriend?.(member)}
                      className="px-3 py-1.5 rounded-[4px] bg-[var(--success)] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      {isPending ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />}
                      <span>{isPending ? 'Pending' : 'Add Friend'}</span>
                    </button>
                  )}

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMoreOpen((o) => !o)}
                      aria-label="More user actions"
                      className="p-2 rounded-[4px] bg-[var(--bg-base)] border border-white/10 text-[var(--text-normal)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    {moreOpen && (
                      <div className="absolute right-0 mt-1 w-44 rounded-[6px] bg-[var(--bg-base)] border border-white/10 shadow-xl py-1 z-30">
                        {preferences.developerMode && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(member.id)
                              toast.success('Copied User ID')
                              setMoreOpen(false)
                            }}
                            className="w-full px-3 py-1.5 text-left text-xs text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)] flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy User ID
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            toast.info(`Blocked ${member.username}`)
                            setMoreOpen(false)
                          }}
                          className="w-full px-3 py-1.5 text-left text-xs text-[var(--danger)] hover:bg-[var(--danger)]/15 flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" /> Block User
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Identity & Badges */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 id={titleId} className={`text-xl font-bold text-[var(--text-bright)] ${getNameplateCssClass(member.nameplate_style)}`}>
                    {member.username}
                  </h2>
                  {isProUser(member) && <ProBadge />}
                  {member.pronouns && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--bg-base)] text-[var(--text-muted)]">
                      {member.pronouns}
                    </span>
                  )}
                </div>
                {member.status_text && (
                  <p className="text-xs text-[var(--text-normal)] mt-0.5">
                    {member.status_emoji} {member.status_text}
                  </p>
                )}
              </div>

              {earnedBadges.length > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.06]">
                  {earnedBadges.map((b) => (
                    <span
                      key={b.id}
                      title={`${b.name}: ${b.description}`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold"
                      style={{ color: b.color }}
                    >
                      {b.icon === 'Compass' ? (
                        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{b.name}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Live Activity Card */}
            <div className="mb-4 px-3.5 py-2.5 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between text-xs">
              {activity?.name ? (
                <span className="inline-flex items-center gap-2 text-[var(--success)] font-semibold">
                  <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                  <span>Playing {activity.name}</span>
                </span>
              ) : (
                <span className="text-[var(--text-normal)] font-medium">
                  {isOnline ? `Online on ${brand.name}` : 'Offline'}
                </span>
              )}
              <span className="text-[11px] text-[var(--text-muted)]">
                Member since {member.created_at ? new Date(member.created_at).toLocaleDateString() : '2026'}
              </span>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-4 border-b border-white/[0.08] mb-4">
              {[
                { id: 'about', label: 'About Me' },
                { id: 'servers', label: `Mutual Servers (${mutualServers.length})` },
                { id: 'friends', label: `Mutual Friends (${mutualFriends.length})` },
                { id: 'badges', label: `Badges & Quests (${targetCosmetics.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`pb-2 text-xs font-semibold border-b-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    tab === t.id
                      ? 'border-[var(--accent)] text-[var(--text-bright)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-normal)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="max-h-60 overflow-y-auto space-y-4">
              {tab === 'about' && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                      Bio
                    </p>
                    <p className="text-sm text-[var(--text-normal)] whitespace-pre-wrap">
                      {member.bio || 'No bio set yet.'}
                    </p>
                  </div>

                  {links.length > 0 && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                        Links
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {links.map((l, i) => (
                          <a
                            key={i}
                            href={l.url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded bg-[var(--bg-base)] border border-white/10 text-xs text-[var(--text-link)] inline-flex items-center gap-1 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          >
                            <span>{l.label}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {!isSelf && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Note (Only visible to you)
                        </p>
                        {noteSaving && <span className="text-[10px] text-[var(--text-muted)]">Saving...</span>}
                      </div>
                      <textarea
                        rows={2}
                        value={note}
                        onChange={(e) => handleNoteChange(e.target.value)}
                        placeholder="Click to add a private note..."
                        className="w-full px-3 py-2 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] resize-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      />
                    </div>
                  )}
                </div>
              )}

              {tab === 'servers' && (
                <div className="space-y-2">
                  {mutualServers.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">No mutual servers.</p>
                  ) : (
                    mutualServers.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onSelectCommunity?.(s)
                          onClose?.()
                        }}
                        className="w-full p-2.5 rounded-[6px] bg-[var(--bg-base)] hover:bg-[var(--bg-row-hover)] flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <div className="h-8 w-8 rounded-[8px] bg-[var(--accent)]/20 text-[var(--accent)] font-bold text-xs flex items-center justify-center shrink-0">
                          {s.name?.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="text-sm font-medium text-[var(--text-bright)] truncate">{s.name}</span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {tab === 'friends' && (
                <div className="space-y-2">
                  {mutualFriends.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">No mutual friends.</p>
                  ) : (
                    mutualFriends.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onSelectUser?.(f)}
                        className="w-full p-2.5 rounded-[6px] bg-[var(--bg-base)] hover:bg-[var(--bg-row-hover)] flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <div className="h-8 w-8 rounded-full bg-[var(--bg-elevated)] text-xs font-bold flex items-center justify-center shrink-0 overflow-hidden">
                          {f.avatar ? (
                            <img src={f.avatar} alt={f.username} className="h-full w-full object-cover" />
                          ) : (
                            f.username?.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <span className="text-sm font-medium text-[var(--text-bright)] truncate">{f.username}</span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {tab === 'badges' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {targetCosmetics.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">No quest rewards unlocked yet.</p>
                  ) : (
                    targetCosmetics.map((c) => (
                      <div
                        key={c.cosmetic_id}
                        className="p-3 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.06] flex items-center gap-2.5"
                      >
                        <Award className="h-4 w-4 text-[var(--warning)] shrink-0" aria-hidden="true" />
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-bright)] capitalize">
                            {c.cosmetic_id.replace(/-/g, ' ')}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)] capitalize">
                            {c.cosmetic_type.replace('_', ' ')}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </m.div>
      </m.div>
    </AnimatePresence>,
    document.body
  )
}
