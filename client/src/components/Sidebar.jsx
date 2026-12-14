import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import {
  UserPlus,
  Search,
  ChevronDown,
  ChevronRight,
  Plus,
  Hash,
  Lock,
  Volume2,
  Users,
  Copy,
  Check,
  Phone,
  Video,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Settings,
  Mic,
  MicOff,
  Headphones,
  HeadphoneOff,
  LogOut,
  Trash2,
  Award,
  ShoppingBag,
  Inbox,
  Coins,
  Pencil,
  X,
  User,
  PlusCircle,
  Gamepad2,
  ShieldAlert,
} from 'lucide-react'
import { features } from '../config/brand'
import ProBadge from './icons/ProBadge'
import { isProUser } from '../lib/pro'
import StoriesBar from './StoriesBar'
import HuddleBar from './HuddleBar'
import MobileBottomSheet from './MobileBottomSheet'
import DecoratedAvatar from './DecoratedAvatar'
import ProfileEffectOverlay from './ProfileEffectOverlay'
import GameActivityCard from './GameActivityCard'
import { useCall } from '../context/CallContext'
import { useHuddle } from '../context/HuddleContext'
import { useToast } from '../context/ToastContext'
import { formatDuration, formatRelativeTime } from '../lib/formatters'
import { getBannerStyle, getBadgeMeta, getNameplateCssClass } from '../lib/cosmetics'

function formatMessagePreview(msg, currentUserId) {
  if (!msg) return ''
  const prefix = msg.sender_id === currentUserId ? 'You: ' : ''
  if (msg.text) return `${prefix}${msg.text}`
  if (msg.attachment_type === 'image') return `${prefix}sent a photo`
  if (msg.attachment_type === 'audio') return `${prefix}Voice note`
  return `${prefix}sent an attachment`
}

function hasDraft(key) {
  try {
    return Boolean(localStorage.getItem(`whatschat_draft_${key}`)?.trim())
  } catch {
    return false
  }
}

const PRESENCE_OPTIONS = [
  { id: 'online', label: 'Online', dot: 'bg-[var(--success)]' },
  { id: 'idle', label: 'Idle', dot: 'bg-[var(--warning)]' },
  { id: 'dnd', label: 'Do Not Disturb', dot: 'bg-[var(--danger)]' },
  { id: 'invisible', label: 'Invisible', dot: 'bg-[var(--text-muted)]' },
]

export default function Sidebar({
  activeView, // 'home' | 'calls' | communityId
  activeCommunity,
  currentUserId,
  profile,
  profilesById,
  friends,
  groups,
  channels,
  stories,
  viewedStoryIds,
  activeTarget,
  onSelectFriend,
  onSelectConversation,
  onlineUserIds,
  unreadCounts,
  lastMessages,
  convUnreadCounts = {},
  convLastMessages = {},
  pendingRequestsCount,
  draftVersion = 0,
  onOpenAddFriend,
  onOpenServerSettings,
  onOpenDeleteServer,
  onLeaveServer,
  onEditChannel,
  isServerAdmin = false,
  onChangePresence,
  onOpenCreateGroup,
  onOpenCreateChannel,
  onOpenSearch,
  onOpenCreateStory,
  onOpenStoryGroup,
  onOpenProfileSettings,
  onOpenSelfFullProfile,
  activitiesByUserId = {},
  homeSection = null,
  onSelectHomeSection,
  onOpenInbox,
  claimableQuestsCount = 0,
  isOpenMobile = true,
  isMobileServersTab = false,
  onCloseMobile,
}) {
  const { callLogs, startCall, activeCall, isMuted: callMuted, toggleMute: toggleCallMute } = useCall()
  const {
    currentHuddle,
    participants: huddleParticipants,
    isMuted: huddleMuted,
    isDeafened: huddleDeafened,
    joinHuddle,
    toggleHuddleMute,
    toggleHuddleDeafen,
  } = useHuddle()
  const { toast } = useToast()

  const [textOpen, setTextOpen] = useState(true)
  const [voiceOpen, setVoiceOpen] = useState(true)
  const [dmsOpen, setDmsOpen] = useState(true)
  const [groupsOpen, setGroupsOpen] = useState(true)
  const [serverMenuOpen, setServerMenuOpen] = useState(false)
  const [presenceMenuOpen, setPresenceMenuOpen] = useState(false)
  const [presenceSubmenuOpen, setPresenceSubmenuOpen] = useState(false)
  const [promoDismissed, setPromoDismissed] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const selfDockRef = useRef(null)

  useEffect(() => {
    if (!presenceMenuOpen) {
      setPresenceSubmenuOpen(false)
      return
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPresenceMenuOpen(false)
    }
    const onPointerDown = (e) => {
      if (selfDockRef.current && !selfDockRef.current.contains(e.target)) {
        setPresenceMenuOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [presenceMenuOpen])

  const sortedFriends = useMemo(() => {
    return [...friends].sort((a, b) => {
      const ta = lastMessages[a.id]?.created_at
        ? new Date(lastMessages[a.id].created_at).getTime()
        : 0
      const tb = lastMessages[b.id]?.created_at
        ? new Date(lastMessages[b.id].created_at).getTime()
        : 0
      return tb - ta
    })
  }, [friends, lastMessages])

  const sortedGroups = useMemo(() => {
    return [...groups].sort((a, b) => {
      const ta = convLastMessages[a.id]?.created_at
        ? new Date(convLastMessages[a.id].created_at).getTime()
        : 0
      const tb = convLastMessages[b.id]?.created_at
        ? new Date(convLastMessages[b.id].created_at).getTime()
        : 0
      return tb - ta
    })
  }, [groups, convLastMessages])

  const textChannels = useMemo(
    () => channels.filter((c) => c.channel_type !== 'voice'),
    [channels]
  )
  const voiceChannels = useMemo(
    () => channels.filter((c) => c.channel_type === 'voice'),
    [channels]
  )

  const handleCopyInvite = () => {
    if (!activeCommunity?.invite_code) return
    navigator.clipboard?.writeText(activeCommunity.invite_code)
    setCopiedCode(true)
    toast.success('Invite code copied')
    setServerMenuOpen(false)
    setTimeout(() => setCopiedCode(false), 1800)
  }

  return (
    <aside
      className={`${
        isOpenMobile ? 'flex' : 'hidden md:flex'
      } flex-1 md:flex-none md:w-[240px] shrink-0 h-full bg-[var(--bg-sidebar)] md:border-r md:border-[var(--border-hairline)] flex-col relative ${
        isMobileServersTab ? 'rounded-tl-[16px] md:rounded-none overflow-hidden' : ''
      }`}
    >
      {/* Column 2 Top Header (h-12) */}
      {activeView === 'calls' ? (
        <div className="h-12 shrink-0 px-4 discord-header-shadow flex items-center justify-between">
          <h1 className="text-sm font-semibold text-[var(--text-bright)]">Call History</h1>
        </div>
      ) : activeView === 'home' ? (
        <div className="h-12 shrink-0 px-2.5 discord-header-shadow flex items-center">
          <button
            type="button"
            onClick={onOpenSearch}
            className="w-full h-7 px-2.5 rounded-md bg-[var(--bg-base)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-bright)] flex items-center justify-between transition-colors"
          >
            <span className="truncate">Find or start a conversation</span>
            <Search className="h-3 w-3 shrink-0 ml-1" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <button
            type="button"
            onClick={() => setServerMenuOpen((o) => !o)}
            className="w-full h-12 shrink-0 px-4 discord-header-shadow hover:bg-[var(--bg-row-hover)] flex items-center justify-between gap-2 transition-colors"
          >
            <h1 className="text-sm font-semibold text-[var(--text-bright)] truncate">
              {activeCommunity?.name || 'Server'}
            </h1>
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
          </button>

          {serverMenuOpen && (
              <div className="hidden md:block absolute left-2.5 right-2.5 top-[52px] z-40 bg-[#111214] border border-white/[0.06] rounded-[4px] p-1.5 space-y-0.5 shadow-xl">
                {activeCommunity?.invite_code && (
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="w-full px-2 py-1.5 rounded-[3px] text-[13px] font-medium text-[#949CF7] hover:bg-[var(--accent)] hover:text-white flex items-center justify-between transition-colors"
                  >
                    <span>Invite People</span>
                    {copiedCode ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )}
                  </button>
                )}
                {isServerAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setServerMenuOpen(false)
                      onOpenServerSettings?.()
                    }}
                    className="w-full px-2 py-1.5 rounded-[3px] text-[13px] font-medium text-[var(--text-normal)] hover:bg-[var(--accent)] hover:text-white flex items-center justify-between transition-colors"
                  >
                    <span>Server Settings</span>
                    <Settings className="h-4 w-4" />
                  </button>
                )}
                {isServerAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setServerMenuOpen(false)
                      onOpenCreateChannel('text')
                    }}
                    className="w-full px-2 py-1.5 rounded-[3px] text-[13px] font-medium text-[var(--text-normal)] hover:bg-[var(--accent)] hover:text-white flex items-center justify-between transition-colors"
                  >
                    <span>Create Channel</span>
                    <Plus className="h-4 w-4" />
                  </button>
                )}
                <div className="my-1 h-px bg-white/[0.06]" />
                {activeCommunity?.owner_id === currentUserId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setServerMenuOpen(false)
                      onOpenDeleteServer?.(activeCommunity)
                    }}
                    className="w-full px-2 py-1.5 rounded-[3px] text-[13px] font-medium text-[var(--danger)] hover:bg-[var(--danger-hover)] hover:text-white flex items-center justify-between transition-colors"
                  >
                    <span>Delete Server</span>
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setServerMenuOpen(false)
                      onLeaveServer?.(activeCommunity)
                    }}
                    className="w-full px-2 py-1.5 rounded-[3px] text-[13px] font-medium text-[var(--danger)] hover:bg-[var(--danger-hover)] hover:text-white flex items-center justify-between transition-colors"
                  >
                    <span>Leave Server</span>
                    <LogOut className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
            <MobileBottomSheet
              isOpen={serverMenuOpen}
              onClose={() => setServerMenuOpen(false)}
              title={activeCommunity?.name || 'Server'}
            >
              <div className="p-2 space-y-1">
                {activeCommunity?.invite_code && (
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[#949CF7] active:bg-[var(--accent)]/20 flex items-center justify-between"
                  >
                    <span>Invite People</span>
                    {copiedCode ? <Check className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  </button>
                )}
                {isServerAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setServerMenuOpen(false)
                      onOpenServerSettings?.()
                    }}
                    className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--text-normal)] active:bg-white/10 flex items-center justify-between"
                  >
                    <span>Server Settings</span>
                    <Settings className="h-4 w-4" />
                  </button>
                )}
                {isServerAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setServerMenuOpen(false)
                      onOpenCreateChannel('text')
                    }}
                    className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--text-normal)] active:bg-white/10 flex items-center justify-between"
                  >
                    <span>Create Channel</span>
                    <Plus className="h-4 w-4" />
                  </button>
                )}
                <div className="my-1 h-px bg-white/[0.06]" />
                {activeCommunity?.owner_id === currentUserId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setServerMenuOpen(false)
                      onOpenDeleteServer?.(activeCommunity)
                    }}
                    className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--danger)] active:bg-[var(--danger-hover)]/20 flex items-center justify-between"
                  >
                    <span>Delete Server</span>
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setServerMenuOpen(false)
                      onLeaveServer?.(activeCommunity)
                    }}
                    className="w-full px-3 min-h-[44px] rounded-[4px] text-sm font-medium text-[var(--danger)] active:bg-[var(--danger-hover)]/20 flex items-center justify-between"
                  >
                    <span>Leave Server</span>
                    <LogOut className="h-4 w-4" />
                  </button>
                )}
              </div>
            </MobileBottomSheet>
        </div>
      )}

      {/* Home View: Friends, Quests, Shop, Inbox + Stories */}
      {activeView === 'home' && (
        <>
          <div className="px-2 pt-2 space-y-0.5">
            {[
              { id: 'friends', label: 'Friends', icon: UserPlus, badge: pendingRequestsCount },
              ...(features.enableQuests
                ? [{ id: 'quests', label: 'Quests', icon: Award, badge: claimableQuestsCount, badgeColor: 'bg-[var(--success)]' }]
                : []),
              ...(features.enableShop
                ? [{ id: 'shop', label: 'Shop', icon: ShoppingBag, orbsPill: profile?.orbs_balance ?? 0 }]
                : []),
              ...(profile?.is_admin
                ? [{ id: 'admin', label: 'Admin Console', icon: ShieldAlert }]
                : []),
            ].map((nav) => {
              const Icon = nav.icon
              const isActive = homeSection === nav.id && !activeTarget
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    onSelectHomeSection?.(nav.id)
                    onCloseMobile?.()
                  }}
                  className={`w-full px-2.5 py-2 rounded-[6px] flex items-center justify-between text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    isActive
                      ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)]'
                      : 'text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-bright)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>{nav.label}</span>
                  </span>
                  {nav.badge > 0 && (
                    <span className={`min-w-[16px] h-4 px-1 rounded-full ${nav.badgeColor || 'bg-[var(--danger)]'} text-white text-[10px] font-bold tabular-nums flex items-center justify-center`}>
                      {nav.badge}
                    </span>
                  )}
                  {typeof nav.orbsPill === 'number' && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[var(--warning)]/15 text-[var(--warning)] text-[10px] font-bold tabular-nums">
                      <Coins className="h-2.5 w-2.5" aria-hidden="true" />
                      {nav.orbsPill}
                    </span>
                  )}
                </button>
              )
            })}
            <button
              type="button"
              onClick={onOpenInbox}
              className="w-full px-2.5 py-2 rounded-[6px] text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-bright)] flex items-center justify-between text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <span className="flex items-center gap-2.5">
                <Inbox className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Inbox</span>
              </span>
            </button>
          </div>

          <StoriesBar
            currentUserId={currentUserId}
            profile={profile}
            stories={stories}
            viewedStoryIds={viewedStoryIds}
            profilesById={profilesById}
            onOpenCreateStory={onOpenCreateStory}
            onOpenStoryGroup={onOpenStoryGroup}
          />
        </>
      )}

      {/* Scrollable List */}
      <div className="flex-1 overflow-y-auto py-2">
        {activeView === 'calls' ? (
          <ul className="space-y-1 px-2">
            {callLogs.length === 0 ? (
              <li className="px-3 py-8 text-center text-xs text-zinc-500">
                No recent calls yet.
              </li>
            ) : (
              callLogs.map((log) => {
                const isCaller = log.caller_id === currentUserId
                const peer = isCaller ? log.receiver : log.caller
                const isMissed = log.status === 'missed' || log.status === 'declined'

                return (
                  <li
                    key={log.id}
                    className="px-2 py-2 rounded-lg hover:bg-white/[0.04] flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-7 w-7 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                        {isMissed ? (
                          <PhoneMissed className="h-3.5 w-3.5 text-red-400" />
                        ) : isCaller ? (
                          <PhoneOutgoing className="h-3.5 w-3.5 text-zinc-300" />
                        ) : (
                          <PhoneIncoming className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate">
                          {peer?.username || 'User'}
                        </p>
                        <p className="text-[10px] text-zinc-500 truncate tabular-nums">
                          {log.status}
                          {log.duration_seconds > 0
                            ? ` · ${formatDuration(log.duration_seconds)}`
                            : ''}{' '}
                          · {formatRelativeTime(log.started_at)}
                        </p>
                      </div>
                    </div>

                    {peer && (
                      <button
                        type="button"
                        onClick={() => startCall(peer, log.call_type)}
                        title={`Redial (${log.call_type})`}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] shrink-0"
                      >
                        {log.call_type === 'video' ? (
                          <Video className="h-3.5 w-3.5" />
                        ) : (
                          <Phone className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </li>
                )
              })
            )}
          </ul>
        ) : activeView === 'home' ? (
          <div className="space-y-4">
            {/* Direct Messages */}
            <div>
              <button
                type="button"
                onClick={() => setDmsOpen((p) => !p)}
                className="w-full px-3 py-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-300"
              >
                <span className="flex items-center gap-1">
                  {dmsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  Direct Messages
                </span>
                <span className="tabular-nums">{friends.length}</span>
              </button>

              {dmsOpen && (
                <ul className="mt-1 space-y-0.5 px-2">
                  {sortedFriends.length === 0 ? (
                    <li className="px-2 py-2 text-xs text-zinc-600">No friends yet</li>
                  ) : (
                    sortedFriends.map((friend) => {
                      const isSelected =
                        activeTarget?.kind === 'dm' && activeTarget.friend.id === friend.id
                      const isOnline = onlineUserIds.has(friend.id)
                      const unread = unreadCounts[friend.id] || 0
                      const lastMsg = lastMessages[friend.id]
                      const friendActivity = activitiesByUserId[friend.id]?.name
                      const statusLabel = friendActivity
                        ? `Playing ${friendActivity}`
                        : friend.status_text
                          ? `${friend.status_emoji || ''} ${friend.status_text}`.trim()
                          : null

                      return (
                        <li key={friend.id} className="relative">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectFriend(friend)
                              onCloseMobile?.()
                            }}
                            className={`w-full px-2 py-1.5 rounded-[4px] flex items-center gap-2.5 text-left transition-colors duration-100 ${
                              isSelected
                                ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)]'
                                : 'text-[var(--text-muted)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-normal)]'
                            }`}
                          >
                            <div className="relative z-10 h-8 w-8 rounded-full bg-[var(--bg-base)] text-[var(--text-normal)] flex items-center justify-center text-[11px] font-semibold uppercase shrink-0">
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
                                className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--bg-sidebar)] ${
                                  isOnline ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]'
                                }`}
                              />
                            </div>

                            <div className="relative z-10 flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <p className="text-xs font-medium truncate">
                                  {friend.username}
                                </p>
                                {lastMsg?.created_at && (
                                  <span className="text-[10px] text-zinc-500 tabular-nums shrink-0">
                                    {formatRelativeTime(lastMsg.created_at)}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-1">
                                <p className="text-[11px] text-zinc-500 truncate">
                                  {draftVersion >= 0 && hasDraft(`dm:${friend.id}`) ? (
                                    <span className="italic text-amber-300/90">Draft</span>
                                  ) : lastMsg ? (
                                    formatMessagePreview(lastMsg, currentUserId)
                                  ) : (
                                    statusLabel || (isOnline ? 'Online' : 'Offline')
                                  )}
                                </p>
                                {unread > 0 && (
                                  <span className="min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold tabular-nums flex items-center justify-center shrink-0">
                                    {unread}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        </li>
                      )
                    })
                  )}
                </ul>
              )}
            </div>

            {/* Group DMs */}
            <div>
              <div className="px-3 py-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setGroupsOpen((p) => !p)}
                  className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-300"
                >
                  {groupsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  Group DMs
                </button>
                <button
                  type="button"
                  onClick={onOpenCreateGroup}
                  title="New Group DM"
                  className="p-0.5 rounded text-zinc-500 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {groupsOpen && (
                <ul className="mt-1 space-y-0.5 px-2">
                  {sortedGroups.map((group) => {
                    const isSelected =
                      activeTarget?.kind === 'conversation' &&
                      activeTarget.conversation.id === group.id
                    const gUnread = convUnreadCounts[group.id] || 0
                    const gLast = convLastMessages[group.id]

                    return (
                      <li key={group.id} className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(group)
                            onCloseMobile?.()
                          }}
                          className={`w-full px-2 py-1.5 rounded-[4px] flex items-center gap-2.5 text-left transition-colors duration-100 ${
                            isSelected
                              ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)]'
                              : 'text-[var(--text-muted)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-normal)]'
                          }`}
                        >
                          <div className="relative z-10 h-7 w-7 rounded-full bg-[var(--bg-base)] flex items-center justify-center shrink-0">
                            <Users className="h-3.5 w-3.5 text-zinc-400" />
                          </div>
                          <div className="relative z-10 flex-1 min-w-0">
                            <span className="text-xs font-medium truncate block">
                              {group.name}
                            </span>
                            {gLast && (
                              <span className="text-[10px] text-zinc-500 truncate block">
                                {formatMessagePreview(gLast, currentUserId)}
                              </span>
                            )}
                          </div>
                          {gUnread > 0 && (
                            <span className="relative z-10 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold tabular-nums flex items-center justify-center shrink-0">
                              {gUnread}
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : (
          /* Server View: TEXT CHANNELS + VOICE CHANNELS */
          <div className="space-y-4">
            {/* TEXT CHANNELS */}
            <div>
              <div className="px-3 py-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setTextOpen((p) => !p)}
                  className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-300"
                >
                  {textOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  Text Channels
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCreateChannel('text')}
                  title="Create Text Channel"
                  className="p-0.5 rounded text-zinc-500 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {textOpen && (
                <ul className="mt-1 space-y-0.5 px-2">
                  {textChannels.map((channel) => {
                    const isSelected =
                      activeTarget?.kind === 'conversation' &&
                      activeTarget.conversation.id === channel.id
                    const cUnread = convUnreadCounts[channel.id] || 0

                    return (
                      <li key={channel.id} className="group/ch relative">
                        <div
                          className={`w-full px-2 py-1.5 rounded-[4px] flex items-center justify-between gap-1.5 transition-colors duration-100 ${
                            isSelected
                              ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)]'
                              : 'text-[var(--text-muted)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-normal)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectConversation(channel)
                              onCloseMobile?.()
                            }}
                            className="flex-1 min-w-0 flex items-center gap-2 text-left"
                          >
                            {channel.is_private ? (
                              <Lock className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                            ) : (
                              <Hash className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                            )}
                            <span className="text-[14px] font-medium truncate">
                              {channel.name}
                            </span>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            {isServerAdmin && onEditChannel && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onEditChannel(channel)
                                }}
                                title="Edit Channel"
                                className="opacity-0 group-hover/ch:opacity-100 p-0.5 rounded-[3px] text-[var(--text-muted)] hover:text-[var(--text-bright)] transition-opacity duration-100"
                              >
                                <Settings className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {cUnread > 0 && (
                              <span className="min-w-[16px] h-4 px-1 rounded-full bg-[var(--danger)] text-white text-[10px] font-bold tabular-nums flex items-center justify-center shrink-0">
                                {cUnread}
                              </span>
                            )}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            {/* VOICE CHANNELS */}
            <div>
              <div className="px-3 py-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setVoiceOpen((p) => !p)}
                  className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-300"
                >
                  {voiceOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  Voice Channels
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCreateChannel('voice')}
                  title="Create Voice Channel"
                  className="p-0.5 rounded text-zinc-500 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {voiceOpen && (
                <ul className="mt-1 space-y-1 px-2">
                  {voiceChannels.length === 0 ? (
                    <li className="px-2 py-1 text-[11px] text-zinc-600">
                      No voice channels yet
                    </li>
                  ) : (
                    voiceChannels.map((vc) => {
                      const inThisVoice = currentHuddle?.conversation?.id === vc.id

                      return (
                        <li key={vc.id} className="group/vc">
                          <div
                            className={`w-full px-2 py-1.5 rounded-[4px] flex items-center justify-between gap-1.5 transition-colors duration-100 ${
                              inThisVoice
                                ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)]'
                                : 'text-[var(--text-muted)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-normal)]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => joinHuddle(vc)}
                              className="flex-1 min-w-0 flex items-center gap-2 text-left"
                            >
                              <Volume2
                                className={`h-4 w-4 shrink-0 ${
                                  inThisVoice ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'
                                }`}
                              />
                              <span className="text-[14px] font-medium truncate">{vc.name}</span>
                            </button>
                            {isServerAdmin && onEditChannel && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onEditChannel(vc)
                                }}
                                title="Edit Channel"
                                className="opacity-0 group-hover/vc:opacity-100 p-0.5 rounded-[3px] text-[var(--text-muted)] hover:text-[var(--text-bright)] transition-opacity duration-100 shrink-0"
                              >
                                <Settings className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          {/* Nested Connected Participants */}
                          {inThisVoice && huddleParticipants.length > 0 && (
                            <ul className="mt-1 ml-4 space-y-1 border-l border-white/[0.07] pl-2.5">
                              {huddleParticipants.map((p) => (
                                <li
                                  key={p.user_id}
                                  className="flex items-center justify-between gap-2 py-0.5 text-xs text-zinc-300"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className={`h-5 w-5 rounded-full bg-[#18181d] text-[9px] font-bold uppercase flex items-center justify-center shrink-0 overflow-hidden ${
                                        !p.is_muted
                                          ? 'ring-2 ring-emerald-500'
                                          : 'border border-white/15'
                                      }`}
                                    >
                                      {p.avatar ? (
                                        <img
                                          src={p.avatar}
                                          alt={p.username}
                                          className="h-full w-full object-cover"
                                        />
                                      ) : (
                                        p.username?.slice(0, 2) || '?'
                                      )}
                                    </div>
                                    <span className="truncate text-[11px]">{p.username}</span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0 text-zinc-500">
                                    {p.is_muted && <MicOff className="h-3 w-3 text-red-400" />}
                                    {p.is_deafened && (
                                      <HeadphoneOff className="h-3 w-3 text-red-400" />
                                    )}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      )
                    })
                  )}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Stacked Voice Connected Bar */}
      <HuddleBar />

      {/* Discord Bottom User Control Dock + Self Profile Popover (desktop) */}
      <div
        ref={selfDockRef}
        className="hidden md:flex relative px-2.5 py-2 border-t border-[var(--border-hairline)] bg-[var(--bg-dock)] items-center justify-between gap-1.5"
      >
        <AnimatePresence>
          {presenceMenuOpen && (
            <m.div
              role="dialog"
              aria-modal="false"
              aria-label="Your profile menu"
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.14 }}
              className="absolute bottom-full left-2 mb-2 w-[300px] rounded-[12px] bg-[var(--bg-elevated)] border border-white/10 shadow-2xl overflow-hidden z-50"
            >
              <ProfileEffectOverlay effectId={profile?.profile_effect} />

              {/* Top Banner */}
              <div
                className="h-20 relative"
                style={getBannerStyle(profile?.equipped_banner, profile?.banner_color || 'var(--accent)', profile?.banner_url)}
              />

              <div className="px-3.5 pb-3.5 relative z-20 space-y-2.5">
                {/* Avatar + Thought Bubble Status */}
                <div className="flex items-end gap-2.5 -mt-9">
                  <DecoratedAvatar
                    src={profile?.avatar}
                    username={profile?.username}
                    decorationId={profile?.avatar_decoration || profile?.equipped_frame}
                    sizeClass="h-16 w-16"
                    textClass="text-lg"
                    borderClass="border-4 border-[var(--bg-elevated)]"
                    isOnline={true}
                    presenceColor={
                      (profile?.presence_status || 'online') === 'online'
                        ? 'var(--success)'
                        : profile?.presence_status === 'idle'
                          ? 'var(--warning)'
                          : profile?.presence_status === 'dnd'
                            ? 'var(--danger)'
                            : 'var(--text-muted)'
                    }
                    ringBgClass="ring-[var(--bg-elevated)]"
                    dotSizeClass="h-3.5 w-3.5"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPresenceMenuOpen(false)
                      onOpenProfileSettings?.()
                    }}
                    className="flex-1 min-w-0 mb-0.5 px-2.5 py-1.5 rounded-[10px] bg-[var(--bg-base)] border border-white/[0.08] text-left text-[11px] text-[var(--text-muted)] hover:text-[var(--text-bright)] flex items-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <PlusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {profile?.status_text
                        ? `${profile.status_emoji || ''} ${profile.status_text}`.trim()
                        : 'Set a custom status'}
                    </span>
                  </button>
                </div>

                {/* Display Name + Username + Badges */}
                <div>
                  <h3 className={`text-base font-bold text-[var(--text-bright)] truncate ${getNameplateCssClass(profile?.nameplate_style)}`}>
                    {profile?.username || 'You'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className="text-xs text-[var(--text-muted)] truncate">
                      @{profile?.username || 'user'}
                    </span>
                    {profile?.pronouns && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-base)] text-[var(--text-muted)]">
                        {profile.pronouns}
                      </span>
                    )}
                    {Array.isArray(profile?.equipped_badges) &&
                      profile.equipped_badges.map((bid) => {
                        const b = getBadgeMeta(bid)
                        if (!b) return null
                        return (
                          <span
                            key={bid}
                            title={b.name}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-base)] font-semibold"
                            style={{ color: b.color }}
                          >
                            {b.name}
                          </span>
                        )
                      })}
                  </div>
                </div>

                <GameActivityCard activity={activitiesByUserId[profile?.id]} />

                {/* Amp up your profile promo card */}
                {!promoDismissed && (
                  <div className="p-3 rounded-[8px] bg-[var(--bg-base)] border border-[var(--accent)]/30 space-y-2.5 relative">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[var(--text-bright)]">Amp up your profile</p>
                      <button
                        type="button"
                        onClick={() => setPromoDismissed(true)}
                        aria-label="Dismiss promo"
                        className="p-0.5 text-[var(--text-muted)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPresenceMenuOpen(false)
                          onSelectHomeSection?.('quests')
                        }}
                        className="py-1.5 px-2.5 rounded-[6px] bg-[var(--bg-surface)] hover:bg-[var(--bg-row-hover)] border border-white/[0.08] text-xs font-semibold text-[var(--text-bright)] flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <Award className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                        <span>Quests</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPresenceMenuOpen(false)
                          onSelectHomeSection?.('shop')
                        }}
                        className="py-1.5 px-2.5 rounded-[6px] bg-[var(--bg-surface)] hover:bg-[var(--bg-row-hover)] border border-white/[0.08] text-xs font-semibold text-[var(--text-bright)] flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <ShoppingBag className="h-3.5 w-3.5 text-[var(--warning)]" aria-hidden="true" />
                        <span>Shop</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Action Card 1: Edit Profile, Presence, Badges, Orbs */}
                <div className="rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] divide-y divide-white/[0.06] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setPresenceMenuOpen(false)
                      onOpenProfileSettings?.()
                    }}
                    className="w-full px-3 py-2 text-xs text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-bright)] flex items-center justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Pencil className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                      <span>Edit Profile</span>
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--accent)] text-white text-[9px] font-bold uppercase">
                      NEW
                    </span>
                  </button>

                  <div>
                    <button
                      type="button"
                      onClick={() => setPresenceSubmenuOpen((o) => !o)}
                      className="w-full px-3 py-2 text-xs text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-bright)] flex items-center justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            PRESENCE_OPTIONS.find((o) => o.id === (profile?.presence_status || 'online'))?.dot ||
                            'bg-[var(--success)]'
                          }`}
                        />
                        <span>
                          {PRESENCE_OPTIONS.find((o) => o.id === (profile?.presence_status || 'online'))?.label ||
                            'Online'}
                        </span>
                      </span>
                      <ChevronRight
                        className={`h-3.5 w-3.5 text-[var(--text-muted)] transition-transform ${
                          presenceSubmenuOpen ? 'rotate-90' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {presenceSubmenuOpen && (
                      <div className="px-2 pb-2 pt-1 space-y-0.5 bg-[var(--bg-surface)]">
                        {PRESENCE_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              onChangePresence?.(opt.id)
                              setPresenceMenuOpen(false)
                            }}
                            className={`w-full px-2.5 py-1.5 rounded text-xs flex items-center gap-2 hover:bg-[var(--bg-row-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                              (profile?.presence_status || 'online') === opt.id
                                ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)] font-semibold'
                                : 'text-[var(--text-normal)]'
                            }`}
                          >
                            <span className={`h-2 w-2 rounded-full ${opt.dot}`} />
                            <span>{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setPresenceMenuOpen(false)
                      onSelectHomeSection?.('shop')
                    }}
                    className="w-full px-3 py-2 text-xs text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-bright)] flex items-center justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Award className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                      <span>Badges &amp; Cosmetics</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPresenceMenuOpen(false)
                      onSelectHomeSection?.('quests')
                    }}
                    className="w-full px-3 py-2 text-xs text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-bright)] flex items-center justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Coins className="h-3.5 w-3.5 text-[var(--warning)]" aria-hidden="true" />
                      <span className="tabular-nums font-medium">{profile?.orbs_balance ?? 0} Orbs</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  </button>
                </div>

                {/* Action Card 2: View Full Profile, Copy User ID */}
                <div className="rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] divide-y divide-white/[0.06] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setPresenceMenuOpen(false)
                      onOpenSelfFullProfile?.()
                    }}
                    className="w-full px-3 py-2 text-xs text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-bright)] flex items-center justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <User className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                      <span>View Full Profile</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (profile?.id) {
                        navigator.clipboard.writeText(profile.id)
                        toast.success('Copied User ID')
                      }
                      setPresenceMenuOpen(false)
                    }}
                    className="w-full px-3 py-2 text-xs text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-bright)] flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>Copy User ID</span>
                  </button>
                </div>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setPresenceMenuOpen((o) => !o)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left p-1 rounded-lg hover:bg-white/[0.05] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <DecoratedAvatar
            src={profile?.avatar}
            username={profile?.username}
            decorationId={profile?.avatar_decoration || profile?.equipped_frame}
            sizeClass="h-8 w-8"
            textClass="text-[11px]"
            borderClass="border border-white/10"
            isOnline={true}
            ringBgClass="ring-[var(--bg-base)]"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className={`text-xs font-semibold text-white truncate ${getNameplateCssClass(profile?.nameplate_style)}`}>
                {profile?.username || 'You'}
              </p>
              {isProUser(profile) && <ProBadge />}
            </div>
            <p className="text-[10px] text-zinc-400 truncate">
              {activitiesByUserId[profile?.id]?.name ? (
                <span className="text-[var(--success)] font-medium">
                  Playing {activitiesByUserId[profile.id].name}
                </span>
              ) : profile?.status_text ? (
                `${profile.status_emoji || ''} ${profile.status_text}`.trim()
              ) : (
                'Online'
              )}
            </p>
          </div>
        </button>

        {/* Mute, Deafen, Settings */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (activeCall) {
                toggleCallMute()
              } else {
                toggleHuddleMute()
              }
            }}
            aria-label={(activeCall ? callMuted : huddleMuted) ? 'Unmute Mic' : 'Mute Mic'}
            title={(activeCall ? callMuted : huddleMuted) ? 'Unmute Mic' : 'Mute Mic'}
            className={`p-1.5 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] ${
              (activeCall ? callMuted : huddleMuted)
                ? 'text-red-400 bg-red-500/10'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {(activeCall ? callMuted : huddleMuted) ? (
              <MicOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleHuddleDeafen}
            title={huddleDeafened ? 'Undeafen Audio' : 'Deafen Audio'}
            className={`p-1.5 rounded-lg transition-colors ${
              huddleDeafened
                ? 'text-red-400 bg-red-500/10'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {huddleDeafened ? (
              <HeadphoneOff className="h-4 w-4" />
            ) : (
              <Headphones className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenProfileSettings}
            title="User Settings"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  )
}
