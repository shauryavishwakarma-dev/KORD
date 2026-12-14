import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { playNotificationPop, showBrowserNotification } from '../lib/notifications'
import ConnectionBanner from '../components/ConnectionBanner'
import NavRail from '../components/NavRail'
import Sidebar from '../components/Sidebar'
import ChatWindow from '../components/ChatWindow'
import ThreadPanel from '../components/ThreadPanel'
import MemberList from '../components/MemberList'
import ContextMenu from '../components/ContextMenu'
import MobileBottomNav from '../components/MobileBottomNav'
import MobileYouTab from '../components/MobileYouTab'
import { Copy, LogOut, Pencil, Pin, Reply, Settings, Trash2, UserPlus } from 'lucide-react'
import { CallProvider, useCall } from '../context/CallContext'
import { HuddleProvider, useHuddle } from '../context/HuddleContext'
import { usePreferences } from '../context/PreferencesContext'

const AddFriendModal = lazy(() => import('../components/AddFriendModal'))
const CommunityModal = lazy(() => import('../components/CommunityModal'))
const CreateGroupModal = lazy(() => import('../components/CreateGroupModal'))
const CreateChannelModal = lazy(() => import('../components/CreateChannelModal'))
const SearchModal = lazy(() => import('../components/SearchModal'))
const CreateStoryModal = lazy(() => import('../components/CreateStoryModal'))
const StoryViewerModal = lazy(() => import('../components/StoryViewerModal'))
const SettingsOverlay = lazy(() => import('../components/settings/SettingsOverlay'))
const UserProfilePopout = lazy(() => import('../components/UserProfilePopout'))
const UserProfileModal = lazy(() => import('../components/UserProfileModal'))
const QuestsPage = lazy(() => import('../pages/QuestsPage'))
const FriendsPage = lazy(() => import('../pages/FriendsPage'))
const ShopPage = lazy(() => import('../pages/ShopPage'))
const InboxPopover = lazy(() => import('../components/InboxPopover'))
const ForwardModal = lazy(() => import('../components/ForwardModal'))
const CreatePollModal = lazy(() => import('../components/CreatePollModal'))
const ServerSettingsModal = lazy(() => import('../components/ServerSettingsModal'))
const EditChannelModal = lazy(() => import('../components/EditChannelModal'))
const DeleteConfirmModal = lazy(() => import('../components/DeleteConfirmModal'))
const DownloadAppModal = lazy(() => import('../components/DownloadAppModal'))
const QuestsModal = lazy(() => import('../components/QuestsModal'))
const IncomingCallModal = lazy(() => import('../components/IncomingCallModal'))
const ActiveCallModal = lazy(() => import('../components/ActiveCallModal'))

const PAGE_SIZE = 50

function ChatPageContent() {
  const { user, profile, signOut, updateProfile } = useAuth()
  const { toast } = useToast()
  const { preferences } = usePreferences()

  // Navigation & target state
  const [activeView, setActiveView] = useState('home') // 'home' | 'calls' | communityId
  const [homeSection, setHomeSection] = useState('friends') // 'friends' | 'quests' | 'shop' | 'discover'
  const [mobileTab, setMobileTab] = useState('messages') // 'servers' | 'messages' | 'calls' | 'you'
  const [activeTarget, setActiveTarget] = useState(null) // { kind: 'dm', friend } | { kind: 'conversation', conversation } | null
  const [realtimeStatus, setRealtimeStatus] = useState('SUBSCRIBED')

  // Data state
  const [friendRequests, setFriendRequests] = useState([])
  const [communities, setCommunities] = useState([])
  const [conversations, setConversations] = useState([])
  const [profilesById, setProfilesById] = useState({})
  const [activeMembers, setActiveMembers] = useState([])

  // Messages, pagination, threads & reactions
  const [dmMessages, setDmMessages] = useState([])
  const [channelMessages, setChannelMessages] = useState([])
  const [hasMoreMessages, setHasMoreMessages] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [reactions, setReactions] = useState([])
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [activeThreadParentId, setActiveThreadParentId] = useState(null)

  // Unreads & last messages (DMs + Conversations)
  const [unreadCounts, setUnreadCounts] = useState({})
  const [lastMessages, setLastMessages] = useState({})
  const [convUnreadCounts, setConvUnreadCounts] = useState({})
  const [convLastMessages, setConvLastMessages] = useState({})
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set())
  const [activitiesByUserId, setActivitiesByUserId] = useState({})
  const [detectedGame, setDetectedGame] = useState('')
  const [isFriendTyping, setIsFriendTyping] = useState(false)

  // Modals
  const [isAddFriendOpen, setIsAddFriendOpen] = useState(false)
  const [isCommunityModalOpen, setIsCommunityModalOpen] = useState(false)
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false)
  const [isCreateChannelOpen, setIsCreateChannelOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isCreateStoryOpen, setIsCreateStoryOpen] = useState(false)
  const [isProfileSettingsOpen, setIsProfileSettingsOpen] = useState(false)
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false)
  const [isQuestsModalOpen, setIsQuestsModalOpen] = useState(false)
  const [isInboxOpen, setIsInboxOpen] = useState(false)
  const [fullProfileMember, setFullProfileMember] = useState(null)
  const [dailyQuests, setDailyQuests] = useState([])
  const [userDailyQuests, setUserDailyQuests] = useState([])
  const [dailyBonusClaimed, setDailyBonusClaimed] = useState(false)
  const [shopItems, setShopItems] = useState([])
  const [unlockedCosmetics, setUnlockedCosmetics] = useState([])
  const [isPollModalOpen, setIsPollModalOpen] = useState(false)
  const [isServerSettingsOpen, setIsServerSettingsOpen] = useState(false)
  const [editingChannel, setEditingChannel] = useState(null)
  const [deleteServerTarget, setDeleteServerTarget] = useState(null)
  const [leaveServerTarget, setLeaveServerTarget] = useState(null)
  const [leaveGroupTarget, setLeaveGroupTarget] = useState(null)
  const [removeFriendTarget, setRemoveFriendTarget] = useState(null)
  const [contextMenu, setContextMenu] = useState({ isOpen: false, x: 0, y: 0, items: [] })
  const [forwardMessage, setForwardMessage] = useState(null)
  const [createChannelType, setCreateChannelType] = useState('text')
  const [showMemberList, setShowMemberList] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  )
  const [popoutMember, setPopoutMember] = useState(null)
  const [activeStoryGroup, setActiveStoryGroup] = useState(null)
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(true)
  const [draftVersion, setDraftVersion] = useState(0)

  // Super-app state: polls, bookmarks, roles
  const [polls, setPolls] = useState([])
  const [pollVotes, setPollVotes] = useState([])
  const [bookmarks, setBookmarks] = useState([])
  const [serverRoles, setServerRoles] = useState([])

  // Stories state
  const [stories, setStories] = useState([])
  const [viewedStoryIds, setViewedStoryIds] = useState(() => new Set())

  const activeTargetRef = useRef(null)
  activeTargetRef.current = activeTarget

  const profilesByIdRef = useRef({})
  profilesByIdRef.current = profilesById

  const typingChannelRef = useRef(null)
  const typingTimeoutRef = useRef(null)

  // Global keyboard shortcuts (Ctrl+K search, Ctrl+, settings, Esc to close modals/thread)
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsSearchOpen((prev) => !prev)
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault()
        setIsProfileSettingsOpen((prev) => !prev)
        return
      }
      if (e.key === 'Escape') {
        if (isSearchOpen) setIsSearchOpen(false)
        else if (isProfileSettingsOpen) setIsProfileSettingsOpen(false)
        else if (isPollModalOpen) setIsPollModalOpen(false)
        else if (isServerSettingsOpen) setIsServerSettingsOpen(false)
        else if (forwardMessage) setForwardMessage(null)
        else if (isAddFriendOpen) setIsAddFriendOpen(false)
        else if (isCommunityModalOpen) setIsCommunityModalOpen(false)
        else if (isCreateGroupOpen) setIsCreateGroupOpen(false)
        else if (isCreateChannelOpen) setIsCreateChannelOpen(false)
        else if (isCreateStoryOpen) setIsCreateStoryOpen(false)
        else if (activeStoryGroup) setActiveStoryGroup(null)
        else if (activeThreadParentId) setActiveThreadParentId(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    isSearchOpen,
    isProfileSettingsOpen,
    isPollModalOpen,
    isServerSettingsOpen,
    forwardMessage,
    isAddFriendOpen,
    isCommunityModalOpen,
    isCreateGroupOpen,
    isCreateChannelOpen,
    isCreateStoryOpen,
    activeStoryGroup,
    activeThreadParentId,
  ])

  // Update profiles.last_seen_at on unload / visibility change
  useEffect(() => {
    if (!user?.id) return
    const touchLastSeen = () => {
      supabase
        .from('profiles')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('id', user.id)
        .then()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        touchLastSeen()
      } else if (document.visibilityState === 'visible') {
        refreshRefs.current.fetchFriendRequests?.()
      }
    }
    window.addEventListener('beforeunload', touchLastSeen)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      touchLastSeen()
      window.removeEventListener('beforeunload', touchLastSeen)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [user?.id])

  // Scoped profile fetcher via public_profiles (excludes email)
  const fetchProfilesByIds = useCallback(async (ids) => {
    const unique = [...new Set((ids || []).filter(Boolean))]
    if (unique.length === 0) return {}
    const { data, error } = await supabase
      .from('public_profiles')
      .select('id, username, avatar, bio, banner_color, banner_url, pronouns, avatar_decoration, profile_effect, nameplate_style, equipped_badges, custom_links, equipped_banner, equipped_frame, presence_status, status_emoji, status_text, last_seen_at, created_at')
      .in('id', unique)
    if (!error && data) {
      const map = {}
      for (const p of data) map[p.id] = p
      setProfilesById((prev) => ({ ...prev, ...map }))
      return map
    }
    return {}
  }, [])

  const fetchProfiles = useCallback(async () => {
    if (profile?.id) {
      setProfilesById((prev) => ({ ...prev, [profile.id]: profile }))
    }
  }, [profile])

  // Fetch friend_requests involving current user and enrich with public_profiles
  const fetchFriendRequests = useCallback(async () => {
    if (!user?.id) return
    const { data, error } = await supabase
      .from('friend_requests')
      .select('id, sender_id, receiver_id, status, created_at')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: false })

    if (!error && data) {
      const ids = data.flatMap((r) => [r.sender_id, r.receiver_id])
      const loaded = await fetchProfilesByIds(ids)
      const merged = { ...profilesByIdRef.current, ...loaded }
      setFriendRequests(
        data.map((r) => ({
          ...r,
          sender: merged[r.sender_id] || null,
          receiver: merged[r.receiver_id] || null,
        }))
      )
    }
  }, [user?.id, fetchProfilesByIds])

  // Fetch joined communities
  const fetchCommunities = useCallback(async () => {
    if (!user?.id) return
    const { data, error } = await supabase
      .from('community_members')
      .select('community:communities(*)')
      .eq('user_id', user.id)

    if (!error && data) {
      setCommunities(data.map((row) => row.community).filter(Boolean))
    }
  }, [user?.id])

  // Fetch accessible conversations (groups & channels) + conversation_reads
  const fetchConversationsAndReads = useCallback(async () => {
    if (!user?.id) return
    const [convRes, readsRes, chanMsgsRes] = await Promise.all([
      supabase
        .from('conversations')
        .select('id, type, community_id, name, description, is_private, created_by, created_at, channel_type, category, slowmode_seconds, disappearing_seconds')
        .order('created_at', { ascending: true }),
      supabase
        .from('conversation_reads')
        .select('conversation_id, last_read_at')
        .eq('user_id', user.id),
      supabase
        .from('channel_messages')
        .select('id, conversation_id, sender_id, text, attachment_type, created_at')
        .is('parent_message_id', null)
        .order('created_at', { ascending: false })
        .limit(200),
    ])

    if (!convRes.error && convRes.data) {
      setConversations(convRes.data)
    }

    const readMap = {}
    for (const r of readsRes.data || []) {
      readMap[r.conversation_id] = new Date(r.last_read_at).getTime()
    }

    const nextConvLast = {}
    const nextConvUnread = {}
    for (const cm of chanMsgsRes.data || []) {
      if (!nextConvLast[cm.conversation_id]) {
        nextConvLast[cm.conversation_id] = cm
      }
      const lastRead = readMap[cm.conversation_id] || 0
      if (
        cm.sender_id !== user.id &&
        new Date(cm.created_at).getTime() > lastRead
      ) {
        nextConvUnread[cm.conversation_id] =
          (nextConvUnread[cm.conversation_id] || 0) + 1
      }
    }
    setConvLastMessages(nextConvLast)
    setConvUnreadCounts(nextConvUnread)
  }, [user?.id])

  // Fetch initial DM last messages & unread counts
  const fetchInitialMessageMeta = useCallback(async () => {
    if (!user?.id) return
    const { data, error } = await supabase
      .from('messages')
      .select('id, sender_id, receiver_id, text, attachment_type, status, created_at')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: false })
      .limit(200)

    if (error || !data) return

    const nextLast = {}
    const nextUnread = {}

    for (const msg of data) {
      const otherId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id
      if (!nextLast[otherId]) nextLast[otherId] = msg
      if (msg.receiver_id === user.id && msg.status !== 'read') {
        nextUnread[otherId] = (nextUnread[otherId] || 0) + 1
      }
    }

    setLastMessages(nextLast)
    setUnreadCounts(nextUnread)
  }, [user?.id])

  // Fetch active 24h stories & viewed story IDs
  const fetchStories = useCallback(async () => {
    if (!user?.id) return
    const [storiesRes, viewsRes] = await Promise.all([
      supabase
        .from('stories')
        .select('id, user_id, media_url, media_type, caption, bg_color, created_at, expires_at')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: true }),
      supabase.from('story_views').select('story_id').eq('viewer_id', user.id),
    ])

    if (!storiesRes.error && storiesRes.data) setStories(storiesRes.data)
    if (!viewsRes.error && viewsRes.data) {
      setViewedStoryIds(new Set(viewsRes.data.map((v) => v.story_id)))
    }
  }, [user?.id])

  const fetchServerRoles = useCallback(async (communityId) => {
    if (!communityId) {
      setServerRoles([])
      return
    }
    const { data, error } = await supabase
      .from('server_roles')
      .select('id, community_id, name, color, can_manage_channels, can_kick, created_at')
      .eq('community_id', communityId)
    if (!error && data) setServerRoles(data)
  }, [])

  const fetchQuestsData = useCallback(async () => {
    if (!user?.id) return
    const todayUtc = new Date().toISOString().slice(0, 10)
    const [qRes, uqRes, bonusRes, shopRes, cosRes] = await Promise.all([
      supabase
        .from('daily_quests')
        .select('id, title, description, action_type, target_count, orb_reward, icon, accent_token, is_active')
        .eq('is_active', true),
      supabase
        .from('user_daily_quests')
        .select('user_id, quest_id, quest_date, status, progress, accepted_at, claimed_at')
        .eq('user_id', user.id)
        .eq('quest_date', todayUtc),
      supabase
        .from('user_daily_bonus')
        .select('quest_date')
        .eq('user_id', user.id)
        .eq('quest_date', todayUtc)
        .maybeSingle(),
      supabase
        .from('shop_items')
        .select('id, name, description, category, rarity, orb_price, css_class, is_active')
        .eq('is_active', true),
      supabase
        .from('user_cosmetics')
        .select('user_id, cosmetic_id, cosmetic_type, unlocked_at')
        .eq('user_id', user.id),
    ])
    if (!qRes.error && qRes.data) setDailyQuests(qRes.data)
    if (!uqRes.error && uqRes.data) setUserDailyQuests(uqRes.data)
    setDailyBonusClaimed(Boolean(bonusRes?.data))
    if (!shopRes.error && shopRes.data) setShopItems(shopRes.data)
    if (!cosRes.error && cosRes.data) setUnlockedCosmetics(cosRes.data)
  }, [user?.id])

  const incrementDailyQuest = useCallback(
    async (actionType, amount = 1) => {
      if (!user?.id || dailyQuests.length === 0) return
      const todayUtc = new Date().toISOString().slice(0, 10)
      const matching = dailyQuests.filter((q) => q.action_type === actionType)
      let updated = false
      for (const q of matching) {
        const uq = userDailyQuests.find((item) => item.quest_id === q.id)
        if (!uq || uq.status === 'claimed' || uq.progress >= q.target_count) continue
        const nextProgress = Math.min(q.target_count, (uq.progress || 0) + amount)
        const nextStatus = nextProgress >= q.target_count ? 'completed' : 'accepted'
        await supabase
          .from('user_daily_quests')
          .update({ progress: nextProgress, status: nextStatus })
          .eq('user_id', user.id)
          .eq('quest_id', q.id)
          .eq('quest_date', todayUtc)
        updated = true
        if (nextStatus === 'completed' && uq.status !== 'completed') {
          toast.success(`Daily Quest ready: ${q.title} (+${q.orb_reward} Orbs)!`)
        }
      }
      if (updated) fetchQuestsData()
    },
    [user?.id, dailyQuests, userDailyQuests, toast, fetchQuestsData]
  )

  useEffect(() => {
    fetchProfiles()
    fetchFriendRequests()
    fetchCommunities()
    fetchConversationsAndReads()
    fetchInitialMessageMeta()
    fetchStories()
    fetchQuestsData()
  }, [
    fetchProfiles,
    fetchFriendRequests,
    fetchCommunities,
    fetchConversationsAndReads,
    fetchInitialMessageMeta,
    fetchStories,
    fetchQuestsData,
  ])

  useEffect(() => {
    if (activeView !== 'home' && activeView !== 'calls') {
      fetchServerRoles(activeView)
    } else {
      setServerRoles([])
    }
  }, [activeView, fetchServerRoles])

  // Derived lists
  const friends = useMemo(() => {
    if (!user?.id) return []
    const map = new Map()
    for (const req of friendRequests) {
      if (req.status !== 'accepted') continue
      const friendProfile = req.sender_id === user.id ? req.receiver : req.sender
      if (friendProfile && !map.has(friendProfile.id)) {
        map.set(friendProfile.id, profilesById[friendProfile.id] || friendProfile)
      }
    }
    return Array.from(map.values())
  }, [friendRequests, user?.id, profilesById])

  const incomingPendingRequests = useMemo(() => {
    if (!user?.id) return []
    return friendRequests.filter(
      (req) => req.receiver_id === user.id && req.status === 'pending'
    )
  }, [friendRequests, user?.id])

  const groups = useMemo(
    () => conversations.filter((c) => c.type === 'group'),
    [conversations]
  )

  const allChannels = useMemo(
    () => conversations.filter((c) => c.type === 'channel'),
    [conversations]
  )

  const activeCommunity = useMemo(
    () => communities.find((c) => c.id === activeView) || null,
    [communities, activeView]
  )

  const communityChannels = useMemo(
    () => allChannels.filter((c) => c.community_id === activeView),
    [allChannels, activeView]
  )

  const totalHomeBadge = useMemo(() => {
    const dmUnread = Object.values(unreadCounts).reduce((acc, n) => acc + n, 0)
    const groupUnread = groups.reduce(
      (acc, g) => acc + (convUnreadCounts[g.id] || 0),
      0
    )
    return dmUnread + groupUnread + incomingPendingRequests.length
  }, [unreadCounts, groups, convUnreadCounts, incomingPendingRequests.length])

  // Mark DM messages as read
  const markMessagesAsRead = useCallback(
    async (friendId) => {
      if (!user?.id || !friendId) return
      await supabase
        .from('messages')
        .update({ status: 'read' })
        .eq('sender_id', friendId)
        .eq('receiver_id', user.id)
        .neq('status', 'read')
    },
    [user?.id]
  )

  // Mark Group/Channel as read in conversation_reads
  const markConversationAsRead = useCallback(
    async (conversationId) => {
      if (!user?.id || !conversationId) return
      setConvUnreadCounts((prev) => ({ ...prev, [conversationId]: 0 }))
      await supabase.from('conversation_reads').upsert(
        {
          conversation_id: conversationId,
          user_id: user.id,
          last_read_at: new Date().toISOString(),
        },
        { onConflict: 'conversation_id,user_id' }
      )
    },
    [user?.id]
  )

  // Fetch reactions for message IDs
  const fetchReactionsForMessages = useCallback(async (ids, isDM) => {
    const validIds = (ids || []).filter((id) => !String(id).startsWith('temp_'))
    if (validIds.length === 0) {
      setReactions([])
      return
    }
    const column = isDM ? 'dm_message_id' : 'channel_message_id'
    const { data, error } = await supabase
      .from('message_reactions')
      .select('id, dm_message_id, channel_message_id, user_id, emoji')
      .in(column, validIds)

    if (!error && data) setReactions(data)
  }, [])

  // Select DM friend (latest 50 messages)
  const handleSelectFriend = useCallback(
    async (friend) => {
      if (!user?.id || !friend) return
      setActiveView('home')
      setActiveTarget({ kind: 'dm', friend })
      setActiveThreadParentId(null)
      setIsFriendTyping(false)
      setLoadingMessages(true)
      setHasMoreMessages(false)
      setActiveMembers([friend, profile].filter(Boolean))
      setUnreadCounts((prev) => ({ ...prev, [friend.id]: 0 }))

      const { data, error } = await supabase
        .from('messages')
        .select(
          'id, sender_id, receiver_id, text, reply_to_id, is_forwarded, expires_at, is_pinned, edited_at, attachment_url, attachment_name, attachment_type, attachment_size, status, created_at'
        )
        .or(
          `and(sender_id.eq.${user.id},receiver_id.eq.${friend.id}),and(sender_id.eq.${friend.id},receiver_id.eq.${user.id})`
        )
        .order('created_at', { ascending: false })
        .limit(PAGE_SIZE)

      if (!error && data) {
        const ordered = [...data].reverse()
        setDmMessages(ordered)
        setHasMoreMessages(data.length === PAGE_SIZE)
        fetchReactionsForMessages(
          ordered.map((m) => m.id),
          true
        )
        const hasUnread = ordered.some(
          (m) => m.sender_id === friend.id && m.receiver_id === user.id && m.status !== 'read'
        )
        if (hasUnread) markMessagesAsRead(friend.id)
      }

      setBookmarks([])
      const { data: dmPolls } = await supabase
        .from('polls')
        .select('id, conversation_id, dm_peer_id, creator_id, question, options, allow_multiple, expires_at, created_at')
        .or(
          `and(creator_id.eq.${user.id},dm_peer_id.eq.${friend.id}),and(creator_id.eq.${friend.id},dm_peer_id.eq.${user.id})`
        )
        .order('created_at', { ascending: true })
      setPolls(dmPolls || [])
      if (dmPolls?.length) {
        const { data: votes } = await supabase
          .from('poll_votes')
          .select('poll_id, user_id, option_id, created_at')
          .in(
            'poll_id',
            dmPolls.map((p) => p.id)
          )
        setPollVotes(votes || [])
      } else {
        setPollVotes([])
      }

      setLoadingMessages(false)
    },
    [user?.id, profile, fetchReactionsForMessages, markMessagesAsRead]
  )

  // Select Group or Channel (latest 50 messages + conversation_reads update)
  const handleSelectConversation = useCallback(
    async (conv) => {
      if (!user?.id || !conv) return
      if (conv.type === 'channel' && conv.community_id) {
        setActiveView(conv.community_id)
      } else {
        setActiveView('home')
      }
      setActiveTarget({ kind: 'conversation', conversation: conv })
      setActiveThreadParentId(null)
      setIsFriendTyping(false)
      setLoadingMessages(true)
      setHasMoreMessages(false)
      markConversationAsRead(conv.id)

      const [msgRes, memRes, bmRes, pollRes] = await Promise.all([
        supabase
          .from('channel_messages')
          .select(
            'id, conversation_id, sender_id, parent_message_id, reply_to_id, is_forwarded, expires_at, text, attachment_url, attachment_name, attachment_type, attachment_size, is_pinned, edited_at, created_at'
          )
          .eq('conversation_id', conv.id)
          .order('created_at', { ascending: false })
          .limit(PAGE_SIZE),
        conv.community_id && !conv.is_private
          ? supabase
              .from('community_members')
              .select('user_id, role, role_color, custom_role_id, custom_role:server_roles(name, color)')
              .eq('community_id', conv.community_id)
          : supabase
              .from('conversation_members')
              .select('user_id, role')
              .eq('conversation_id', conv.id),
        supabase
          .from('channel_bookmarks')
          .select('id, conversation_id, title, url, created_by, created_at')
          .eq('conversation_id', conv.id)
          .order('created_at', { ascending: true }),
        supabase
          .from('polls')
          .select('id, conversation_id, dm_peer_id, creator_id, question, options, allow_multiple, expires_at, created_at')
          .eq('conversation_id', conv.id)
          .order('created_at', { ascending: true }),
      ])

      if (!msgRes.error && msgRes.data) {
        const ordered = [...msgRes.data].reverse()
        setChannelMessages(ordered)
        setHasMoreMessages(msgRes.data.length === PAGE_SIZE)
        fetchReactionsForMessages(
          ordered.map((m) => m.id),
          false
        )
      }
      const neededIds = [
        ...(memRes.data || []).map((r) => r.user_id),
        ...(msgRes.data || []).map((m) => m.sender_id),
      ]
      const loadedProfiles = await fetchProfilesByIds(neededIds)
      const profileMap = { ...profilesByIdRef.current, ...loadedProfiles }

      if (!memRes.error && memRes.data) {
        setActiveMembers(
          memRes.data
            .map((r) => {
              const memberProfile = profileMap[r.user_id]
              return memberProfile
                ? {
                    ...memberProfile,
                    role: r.role,
                    custom_role_id: r.custom_role_id || null,
                    role_color:
                      r.custom_role?.color ||
                      r.role_color ||
                      (r.role === 'owner'
                        ? '#fbbf24'
                        : r.role === 'admin'
                        ? '#e4e4e7'
                        : null),
                  }
                : null
            })
            .filter(Boolean)
        )
      }
      setBookmarks(bmRes.data || [])
      setPolls(pollRes.data || [])
      if (pollRes.data?.length) {
        const { data: votes } = await supabase
          .from('poll_votes')
          .select('poll_id, user_id, option_id, created_at')
          .in(
            'poll_id',
            pollRes.data.map((p) => p.id)
          )
        setPollVotes(votes || [])
      } else {
        setPollVotes([])
      }
      setLoadingMessages(false)
    },
    [user?.id, fetchProfilesByIds, fetchReactionsForMessages, markConversationAsRead]
  )

  // Load older messages pagination
  const handleLoadOlder = useCallback(async () => {
    if (!user?.id || !activeTarget || loadingOlder || !hasMoreMessages) return
    setLoadingOlder(true)

    try {
      if (activeTarget.kind === 'dm') {
        const oldest = dmMessages[0]
        if (!oldest) return
        const friend = activeTarget.friend
        const { data } = await supabase
          .from('messages')
          .select(
            'id, sender_id, receiver_id, text, is_pinned, edited_at, attachment_url, attachment_name, attachment_type, attachment_size, status, created_at'
          )
          .or(
            `and(sender_id.eq.${user.id},receiver_id.eq.${friend.id}),and(sender_id.eq.${friend.id},receiver_id.eq.${user.id})`
          )
          .lt('created_at', oldest.created_at)
          .order('created_at', { ascending: false })
          .limit(PAGE_SIZE)

        if (data) {
          const older = [...data].reverse()
          setDmMessages((prev) => [...older, ...prev])
          setHasMoreMessages(data.length === PAGE_SIZE)
        }
      } else {
        const oldest = channelMessages[0]
        if (!oldest) return
        const { data } = await supabase
          .from('channel_messages')
          .select(
            'id, conversation_id, sender_id, parent_message_id, text, attachment_url, attachment_name, attachment_type, attachment_size, is_pinned, edited_at, created_at'
          )
          .eq('conversation_id', activeTarget.conversation.id)
          .lt('created_at', oldest.created_at)
          .order('created_at', { ascending: false })
          .limit(PAGE_SIZE)

        if (data) {
          const older = [...data].reverse()
          setChannelMessages((prev) => [...older, ...prev])
          setHasMoreMessages(data.length === PAGE_SIZE)
        }
      }
    } finally {
      setLoadingOlder(false)
    }
  }, [user?.id, activeTarget, loadingOlder, hasMoreMessages, dmMessages, channelMessages])

  const handleSelectCommunity = useCallback(
    (comm) => {
      setActiveView(comm.id)
      const firstChannel =
        allChannels.find((c) => c.community_id === comm.id && c.channel_type !== 'voice') ||
        allChannels.find((c) => c.community_id === comm.id)
      if (firstChannel) {
        handleSelectConversation(firstChannel)
      } else {
        setActiveTarget(null)
        setActiveThreadParentId(null)
      }
    },
    [allChannels, handleSelectConversation]
  )

  // Stable refs for Realtime callbacks to prevent unnecessary re-subscriptions
  const profileRef = useRef(profile)
  profileRef.current = profile
  const refreshRefs = useRef({})
  refreshRefs.current = {
    fetchFriendRequests,
    fetchConversationsAndReads,
    fetchCommunities,
    fetchStories,
  }

  // Realtime: workspace metadata + stories
  useEffect(() => {
    if (!user?.id) return

    const channel = supabase
      .channel(`workspace-meta:${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friend_requests', filter: `receiver_id=eq.${user.id}` },
        () => {
          refreshRefs.current.fetchFriendRequests()
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friend_requests', filter: `sender_id=eq.${user.id}` },
        () => {
          refreshRefs.current.fetchFriendRequests()
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'friend_requests' },
        (payload) => {
          const row = payload.old
          if (!row?.sender_id || row.sender_id === user.id || row.receiver_id === user.id) {
            refreshRefs.current.fetchFriendRequests()
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        () => refreshRefs.current.fetchConversationsAndReads()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'community_members' },
        () => refreshRefs.current.fetchCommunities()
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        (payload) => {
          if (payload.new) {
            setProfilesById((prev) => ({ ...prev, [payload.new.id]: payload.new }))
            if (
              activeTargetRef.current?.kind === 'dm' &&
              activeTargetRef.current.friend.id === payload.new.id
            ) {
              setActiveTarget((prev) =>
                prev?.kind === 'dm' ? { ...prev, friend: payload.new } : prev
              )
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stories' },
        () => refreshRefs.current.fetchStories()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'story_views' },
        () => refreshRefs.current.fetchStories()
      )
      .subscribe((status) => {
        setRealtimeStatus(status)
      })

    const notifyChannel = supabase
      .channel(`user-notify:${user.id}`, {
        config: { broadcast: { self: false } },
      })
      .on('broadcast', { event: 'friend_request_changed' }, () => {
        refreshRefs.current.fetchFriendRequests()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
      supabase.removeChannel(notifyChannel)
    }
  }, [user?.id])

  // Desktop auto-detect running games every 10s
  useEffect(() => {
    if (!isTauri() || !preferences.shareActivity) {
      setDetectedGame('')
      return
    }
    let cancelled = false
    const poll = () => {
      invoke('detect_running_game')
        .then((game) => {
          if (!cancelled) setDetectedGame(game || '')
        })
        .catch(() => {})
    }
    poll()
    const timer = setInterval(poll, 10000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [preferences.shareActivity])

  const activeGameName = preferences.shareActivity
    ? detectedGame || preferences.currentActivity || ''
    : ''

  // Realtime: Presence ('online-users')
  useEffect(() => {
    if (!user?.id) return

    const channel = supabase.channel('online-users', {
      config: { presence: { key: user.id } },
    })

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState()
        const visibleIds = new Set()
        const nextActivities = {}
        for (const [uid, entries] of Object.entries(state)) {
          const latest = entries?.[0]
          if (latest?.presence_status !== 'invisible') {
            visibleIds.add(uid)
            if (latest?.activity) {
              nextActivities[uid] = {
                name: latest.activity,
                startedAt: latest.activity_started_at || latest.online_at,
              }
            }
          }
        }
        setOnlineUserIds(visibleIds)
        setActivitiesByUserId(nextActivities)
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: user.id,
            presence_status: profile?.presence_status || 'online',
            online_at: new Date().toISOString(),
            activity: activeGameName || null,
            activity_started_at: activeGameName ? new Date().toISOString() : null,
          })
        }
      })

    const notifyChannel = supabase
      .channel(`user-notify:${user.id}`, {
        config: { broadcast: { self: false } },
      })
      .on('broadcast', { event: 'friend_request_changed' }, () => {
        refreshRefs.current.fetchFriendRequests()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
      supabase.removeChannel(notifyChannel)
    }
  }, [user?.id, profile?.presence_status, activeGameName])

  // Realtime: DM messages
  useEffect(() => {
    if (!user?.id) return

    const channel = supabase
      .channel(`messages:${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const newMsg = payload.new
          if (newMsg.sender_id !== user.id && newMsg.receiver_id !== user.id) return

          const otherId =
            newMsg.sender_id === user.id ? newMsg.receiver_id : newMsg.sender_id
          setLastMessages((prev) => ({ ...prev, [otherId]: newMsg }))

          const target = activeTargetRef.current
          const isCurrentDM = target?.kind === 'dm' && target.friend.id === otherId

          if (isCurrentDM) {
            setDmMessages((prev) => {
              if (prev.some((m) => m.id === newMsg.id)) return prev
              return [...prev, newMsg]
            })
            if (newMsg.receiver_id === user.id && newMsg.status !== 'read') {
              supabase.from('messages').update({ status: 'read' }).eq('id', newMsg.id).then()
            }
          } else if (newMsg.receiver_id === user.id) {
            setUnreadCounts((prev) => ({ ...prev, [otherId]: (prev[otherId] || 0) + 1 }))
          }

          if (
            newMsg.sender_id !== user.id &&
            profileRef.current?.presence_status !== 'dnd' &&
            (!isCurrentDM || document.hidden)
          ) {
            playNotificationPop()
            const senderName = profilesByIdRef.current[newMsg.sender_id]?.username || 'New message'
            showBrowserNotification(senderName, newMsg.text || 'Sent an attachment')
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        (payload) => {
          const updated = payload.new
          if (updated.sender_id !== user.id && updated.receiver_id !== user.id) return

          const otherId =
            updated.sender_id === user.id ? updated.receiver_id : updated.sender_id
          setLastMessages((prev) =>
            prev[otherId]?.id === updated.id ? { ...prev, [otherId]: updated } : prev
          )

          const target = activeTargetRef.current
          if (target?.kind === 'dm' && target.friend.id === otherId) {
            setDmMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'messages' },
        (payload) => {
          const deletedId = payload.old?.id
          if (deletedId) {
            setDmMessages((prev) => prev.filter((m) => m.id !== deletedId))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.id])

  // Realtime: Channel / Group messages (global for unreads + active chat updates)
  useEffect(() => {
    if (!user?.id) return

    const channel = supabase
      .channel(`channel-messages-all:${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'channel_messages' },
        (payload) => {
          const newMsg = payload.new
          if (!newMsg.parent_message_id) {
            setConvLastMessages((prev) => ({ ...prev, [newMsg.conversation_id]: newMsg }))
          }

          const target = activeTargetRef.current
          const isCurrentConv =
            target?.kind === 'conversation' &&
            target.conversation.id === newMsg.conversation_id

          if (isCurrentConv) {
            setChannelMessages((prev) =>
              prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
            )
            markConversationAsRead(newMsg.conversation_id)
          } else if (newMsg.sender_id !== user.id && !newMsg.parent_message_id) {
            setConvUnreadCounts((prev) => ({
              ...prev,
              [newMsg.conversation_id]: (prev[newMsg.conversation_id] || 0) + 1,
            }))
          }

          if (
            newMsg.sender_id !== user.id &&
            profileRef.current?.presence_status !== 'dnd' &&
            (!isCurrentConv || document.hidden)
          ) {
            playNotificationPop()
            const senderName = profilesByIdRef.current[newMsg.sender_id]?.username || 'Channel'
            showBrowserNotification(senderName, newMsg.text || 'Sent an attachment')
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'channel_messages' },
        (payload) => {
          const updated = payload.new
          const target = activeTargetRef.current
          if (
            target?.kind === 'conversation' &&
            target.conversation.id === updated.conversation_id
          ) {
            setChannelMessages((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            )
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'channel_messages' },
        (payload) => {
          const deletedId = payload.old?.id
          if (deletedId) {
            setChannelMessages((prev) => prev.filter((m) => m.id !== deletedId))
            setActiveThreadParentId((prev) => (prev === deletedId ? null : prev))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.id, markConversationAsRead])

  // Realtime: Message Reactions
  useEffect(() => {
    if (!user?.id) return

    const channel = supabase
      .channel(`reactions:${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'message_reactions' },
        (payload) => {
          const r = payload.new
          setReactions((prev) => (prev.some((x) => x.id === r.id) ? prev : [...prev, r]))
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'message_reactions' },
        (payload) => {
          const oldId = payload.old?.id
          if (oldId) {
            setReactions((prev) => prev.filter((x) => x.id !== oldId))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.id])

  // Realtime Broadcast: DM typing indicator
  useEffect(() => {
    setIsFriendTyping(false)
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)

    const friendId = activeTarget?.kind === 'dm' ? activeTarget.friend.id : null
    if (!user?.id || !friendId) {
      typingChannelRef.current = null
      return
    }

    const roomName = [user.id, friendId].sort().join(':')
    const channel = supabase.channel(roomName, {
      config: { broadcast: { self: false } },
    })

    channel
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload?.userId === friendId) {
          const typing = Boolean(payload.isTyping)
          setIsFriendTyping(typing)
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
          if (typing) {
            typingTimeoutRef.current = setTimeout(() => setIsFriendTyping(false), 2500)
          }
        }
      })
      .subscribe()

    typingChannelRef.current = channel

    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
      supabase.removeChannel(channel)
      typingChannelRef.current = null
    }
  }, [user?.id, activeTarget?.kind, activeTarget?.friend?.id])

  const handleTyping = useCallback(
    (isTyping) => {
      if (!typingChannelRef.current || !user?.id) return
      typingChannelRef.current.send({
        type: 'broadcast',
        event: 'typing',
        payload: { userId: user.id, isTyping },
      })
    },
    [user?.id]
  )

  // Optimistic Send Message (DM or Group/Channel)
  const handleSendMessage = useCallback(
    async (payload) => {
      if (!user?.id || !activeTarget) return
      const msgData =
        typeof payload === 'string'
          ? { text: payload }
          : {
              text: payload.text || '',
              attachment_url: payload.attachment_url || null,
              attachment_name: payload.attachment_name || null,
              attachment_type: payload.attachment_type || null,
              attachment_size: payload.attachment_size || null,
            }

      const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      const nowIso = new Date().toISOString()
      const replyToId = typeof payload === 'object' ? payload.reply_to_id || null : null
      const disappearSec =
        activeTarget.kind === 'conversation'
          ? activeTarget.conversation.disappearing_seconds || 0
          : 0
      const expiresAt =
        disappearSec > 0 ? new Date(Date.now() + disappearSec * 1000).toISOString() : null

      if (activeTarget.kind === 'dm') {
        const friendId = activeTarget.friend.id
        const optimistic = {
          id: tempId,
          sender_id: user.id,
          receiver_id: friendId,
          reply_to_id: replyToId,
          expires_at: expiresAt,
          ...msgData,
          status: 'sent',
          created_at: nowIso,
          _status: 'sending',
        }
        setDmMessages((prev) => [...prev, optimistic])

        const { data, error } = await supabase
          .from('messages')
          .insert({
            sender_id: user.id,
            receiver_id: friendId,
            reply_to_id: replyToId,
            expires_at: expiresAt,
            ...msgData,
          })
          .select('*')
          .single()

        if (error) {
          setDmMessages((prev) =>
            prev.map((m) => (m.id === tempId ? { ...m, _status: 'failed' } : m))
          )
          toast.error('Failed to send message')
          return
        }

        setDmMessages((prev) => {
          const withoutDup = prev.filter((m) => m.id !== data.id)
          return withoutDup.map((m) => (m.id === tempId ? data : m))
        })
        setLastMessages((prev) => ({ ...prev, [friendId]: data }))
      } else {
        const convId = activeTarget.conversation.id
        const optimistic = {
          id: tempId,
          conversation_id: convId,
          sender_id: user.id,
          parent_message_id: null,
          reply_to_id: replyToId,
          expires_at: expiresAt,
          ...msgData,
          is_pinned: false,
          edited_at: null,
          created_at: nowIso,
          _status: 'sending',
        }
        setChannelMessages((prev) => [...prev, optimistic])

        const { data, error } = await supabase
          .from('channel_messages')
          .insert({
            conversation_id: convId,
            sender_id: user.id,
            reply_to_id: replyToId,
            expires_at: expiresAt,
            ...msgData,
          })
          .select('*')
          .single()

        if (error) {
          setChannelMessages((prev) =>
            prev.map((m) => (m.id === tempId ? { ...m, _status: 'failed' } : m))
          )
          toast.error('Failed to send message')
          return
        }

        setChannelMessages((prev) => {
          const withoutDup = prev.filter((m) => m.id !== data.id)
          return withoutDup.map((m) => (m.id === tempId ? data : m))
        })
        setConvLastMessages((prev) => ({ ...prev, [convId]: data }))
      }
    },
    [user?.id, activeTarget, toast]
  )

  // Retry failed optimistic message
  const handleRetryMessage = useCallback(
    async (failedMsg) => {
      if (!failedMsg) return
      if (activeTarget?.kind === 'dm') {
        setDmMessages((prev) => prev.filter((m) => m.id !== failedMsg.id))
      } else {
        setChannelMessages((prev) => prev.filter((m) => m.id !== failedMsg.id))
      }
      await handleSendMessage({
        text: failedMsg.text,
        attachment_url: failedMsg.attachment_url,
        attachment_name: failedMsg.attachment_name,
        attachment_type: failedMsg.attachment_type,
        attachment_size: failedMsg.attachment_size,
      })
    },
    [activeTarget?.kind, handleSendMessage]
  )

  // Optimistic Send Thread Reply
  const handleSendReply = useCallback(
    async (parentId, payload) => {
      if (!user?.id || activeTarget?.kind !== 'conversation') return
      const msgData =
        typeof payload === 'string'
          ? { text: payload }
          : {
              text: payload.text || '',
              attachment_url: payload.attachment_url || null,
              attachment_name: payload.attachment_name || null,
              attachment_type: payload.attachment_type || null,
              attachment_size: payload.attachment_size || null,
            }

      const convId = activeTarget.conversation.id
      const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      const optimistic = {
        id: tempId,
        conversation_id: convId,
        sender_id: user.id,
        parent_message_id: parentId,
        ...msgData,
        is_pinned: false,
        edited_at: null,
        created_at: new Date().toISOString(),
        _status: 'sending',
      }
      setChannelMessages((prev) => [...prev, optimistic])

      const { data, error } = await supabase
        .from('channel_messages')
        .insert({
          conversation_id: convId,
          sender_id: user.id,
          parent_message_id: parentId,
          ...msgData,
        })
        .select('*')
        .single()

      if (error) {
        setChannelMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, _status: 'failed' } : m))
        )
        toast.error('Failed to send reply')
        return
      }

      setChannelMessages((prev) => {
        const withoutDup = prev.filter((m) => m.id !== data.id)
        return withoutDup.map((m) => (m.id === tempId ? data : m))
      })
    },
    [user?.id, activeTarget, toast]
  )

  // Optimistic Toggle Reaction with rollback
  const handleToggleReaction = useCallback(
    async (messageId, emoji) => {
      if (!user?.id || !activeTarget || String(messageId).startsWith('temp_')) return
      const isDM = activeTarget.kind === 'dm'
      const existing = reactions.find(
        (r) =>
          r.user_id === user.id &&
          r.emoji === emoji &&
          (isDM ? r.dm_message_id === messageId : r.channel_message_id === messageId)
      )

      if (existing) {
        setReactions((prev) => prev.filter((r) => r.id !== existing.id))
        const { error } = await supabase
          .from('message_reactions')
          .delete()
          .eq('id', existing.id)
        if (error) {
          setReactions((prev) => [...prev, existing])
          toast.error('Could not remove reaction')
        }
      } else {
        const tempReactionId = `temp_r_${Date.now()}`
        const optimistic = isDM
          ? { id: tempReactionId, dm_message_id: messageId, user_id: user.id, emoji }
          : { id: tempReactionId, channel_message_id: messageId, user_id: user.id, emoji }

        setReactions((prev) => [...prev, optimistic])
        const payload = isDM
          ? { dm_message_id: messageId, user_id: user.id, emoji }
          : { channel_message_id: messageId, user_id: user.id, emoji }

        const { data, error } = await supabase
          .from('message_reactions')
          .insert(payload)
          .select('id, dm_message_id, channel_message_id, user_id, emoji')
          .single()

        if (error) {
          setReactions((prev) => prev.filter((r) => r.id !== tempReactionId))
          toast.error('Could not add reaction')
        } else if (data) {
          setReactions((prev) => {
            const withoutDup = prev.filter((x) => x.id !== data.id)
            return withoutDup.map((x) => (x.id === tempReactionId ? data : x))
          })
        }
      }
    },
    [user?.id, activeTarget, reactions, toast]
  )

  // Pin / Unpin message (DMs and Channels)
  const handleTogglePin = useCallback(
    async (message) => {
      const isDM = activeTargetRef.current?.kind === 'dm'
      const table = isDM ? 'messages' : 'channel_messages'
      const setter = isDM ? setDmMessages : setChannelMessages
      const nextPinned = !message.is_pinned

      setter((prev) =>
        prev.map((m) => (m.id === message.id ? { ...m, is_pinned: nextPinned } : m))
      )
      const { error } = await supabase
        .from(table)
        .update({ is_pinned: nextPinned })
        .eq('id', message.id)
      if (error) {
        setter((prev) =>
          prev.map((m) => (m.id === message.id ? { ...m, is_pinned: !nextPinned } : m))
        )
        toast.error('Failed to update pin')
      } else {
        toast.success(nextPinned ? 'Message pinned' : 'Message unpinned')
      }
    },
    [toast]
  )

  // Optimistic Edit with rollback (DMs and Channels)
  const handleEditMessage = useCallback(
    async (messageId, nextText) => {
      const isDM = activeTargetRef.current?.kind === 'dm'
      const table = isDM ? 'messages' : 'channel_messages'
      const list = isDM ? dmMessages : channelMessages
      const setter = isDM ? setDmMessages : setChannelMessages

      const prevMsg = list.find((m) => m.id === messageId)
      const editedAt = new Date().toISOString()
      setter((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, text: nextText, edited_at: editedAt } : m
        )
      )
      const { error } = await supabase
        .from(table)
        .update({ text: nextText, edited_at: editedAt })
        .eq('id', messageId)

      if (error && prevMsg) {
        setter((prev) => prev.map((m) => (m.id === messageId ? prevMsg : m)))
        toast.error('Failed to edit message')
      }
    },
    [dmMessages, channelMessages, toast]
  )

  // Optimistic Delete with rollback (DMs and Channels)
  const handleDeleteMessage = useCallback(
    async (messageOrId) => {
      const messageId = typeof messageOrId === 'string' ? messageOrId : messageOrId?.id
      if (!messageId) return
      const isDM = activeTargetRef.current?.kind === 'dm'
      const table = isDM ? 'messages' : 'channel_messages'
      const snapshot = isDM ? dmMessages : channelMessages
      const setter = isDM ? setDmMessages : setChannelMessages

      setter((prev) => prev.filter((m) => m.id !== messageId))
      if (!isDM) {
        setActiveThreadParentId((prev) => (prev === messageId ? null : prev))
      }

      const { error } = await supabase.from(table).delete().eq('id', messageId)
      if (error) {
        setter(snapshot)
        toast.error('Failed to delete message')
      } else {
        toast.info('Message deleted')
      }
    },
    [dmMessages, channelMessages, toast]
  )

  // Derived message views
  const topLevelChannelMessages = useMemo(
    () => channelMessages.filter((m) => !m.parent_message_id),
    [channelMessages]
  )

  const replyCountsByMessageId = useMemo(() => {
    const counts = {}
    for (const m of channelMessages) {
      if (m.parent_message_id) {
        counts[m.parent_message_id] = (counts[m.parent_message_id] || 0) + 1
      }
    }
    return counts
  }, [channelMessages])

  const reactionsByMessageId = useMemo(() => {
    const map = {}
    for (const r of reactions) {
      const targetId = r.dm_message_id || r.channel_message_id
      if (!targetId) continue
      if (!map[targetId]) map[targetId] = []
      map[targetId].push(r)
    }
    return map
  }, [reactions])

  const activeThreadParent = useMemo(
    () => channelMessages.find((m) => m.id === activeThreadParentId) || null,
    [channelMessages, activeThreadParentId]
  )

  const threadReplies = useMemo(
    () =>
      activeThreadParentId
        ? channelMessages.filter((m) => m.parent_message_id === activeThreadParentId)
        : [],
    [channelMessages, activeThreadParentId]
  )

  // Super-App Handlers: Forward, Polls, Bookmarks, Presence, Slash Commands
  const pollVotesByPollId = useMemo(() => {
    const map = {}
    for (const v of pollVotes) {
      if (!map[v.poll_id]) map[v.poll_id] = []
      map[v.poll_id].push(v)
    }
    return map
  }, [pollVotes])

  const handleForwardToTarget = useCallback(
    async (target, msg) => {
      if (!user?.id || !msg) return
      const base = {
        sender_id: user.id,
        text: msg.text || '',
        is_forwarded: true,
        attachment_url: msg.attachment_url || null,
        attachment_name: msg.attachment_name || null,
        attachment_type: msg.attachment_type || null,
        attachment_size: msg.attachment_size || null,
      }
      if (target.kind === 'dm') {
        await supabase.from('messages').insert({ ...base, receiver_id: target.id })
      } else {
        await supabase.from('channel_messages').insert({ ...base, conversation_id: target.id })
      }
      toast.success(`Forwarded to ${target.label}`)
    },
    [user?.id, toast]
  )

  const handleCreatePoll = useCallback(
    async ({ question, options, allow_multiple }) => {
      if (!user?.id || !activeTarget) return
      const payload =
        activeTarget.kind === 'dm'
          ? { creator_id: user.id, dm_peer_id: activeTarget.friend.id, question, options, allow_multiple }
          : { creator_id: user.id, conversation_id: activeTarget.conversation.id, question, options, allow_multiple }

      const { data, error } = await supabase
        .from('polls')
        .insert(payload)
        .select('id, conversation_id, dm_peer_id, creator_id, question, options, allow_multiple, expires_at, created_at')
        .single()
      if (error) throw error
      if (data) setPolls((prev) => [...prev, data])
      toast.success('Poll posted')
    },
    [user?.id, activeTarget, toast]
  )

  const handleTogglePollVote = useCallback(
    async (poll, optionId) => {
      if (!user?.id) return
      const existing = pollVotes.find(
        (v) => v.poll_id === poll.id && v.user_id === user.id && v.option_id === optionId
      )
      if (existing) {
        setPollVotes((prev) =>
          prev.filter(
            (v) => !(v.poll_id === poll.id && v.user_id === user.id && v.option_id === optionId)
          )
        )
        await supabase
          .from('poll_votes')
          .delete()
          .eq('poll_id', poll.id)
          .eq('user_id', user.id)
          .eq('option_id', optionId)
      } else {
        if (!poll.allow_multiple) {
          setPollVotes((prev) =>
            prev.filter((v) => !(v.poll_id === poll.id && v.user_id === user.id))
          )
          await supabase
            .from('poll_votes')
            .delete()
            .eq('poll_id', poll.id)
            .eq('user_id', user.id)
        }
        const nextVote = { poll_id: poll.id, user_id: user.id, option_id: optionId }
        setPollVotes((prev) => [...prev, nextVote])
        await supabase.from('poll_votes').insert(nextVote)
      }
    },
    [user?.id, pollVotes]
  )

  const handleAddBookmark = useCallback(
    async ({ title, url }) => {
      if (!user?.id || activeTarget?.kind !== 'conversation') return
      const { data, error } = await supabase
        .from('channel_bookmarks')
        .insert({
          conversation_id: activeTarget.conversation.id,
          title,
          url,
          created_by: user.id,
        })
        .select('id, conversation_id, title, url, created_by, created_at')
        .single()
      if (!error && data) {
        setBookmarks((prev) => [...prev, data])
        toast.success('Bookmark added')
      }
    },
    [user?.id, activeTarget, toast]
  )

  const handleDeleteBookmark = useCallback(async (id) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id))
    await supabase.from('channel_bookmarks').delete().eq('id', id)
  }, [])

  const handleChangePresence = useCallback(
    async (status) => {
      await updateProfile({ presence_status: status })
      toast.info(`Status set to ${status}`)
    },
    [updateProfile, toast]
  )

  const handleSlashCommand = useCallback(
    async (cmd, argText) => {
      if (['/dnd', '/online', '/idle', '/invisible'].includes(cmd)) {
        await handleChangePresence(cmd.slice(1))
        return
      }
      if (cmd === '/status') {
        const parts = argText.trim().split(/\s+/)
        const emoji = parts[0] || '💬'
        const statusText = parts.slice(1).join(' ')
        await updateProfile({ status_emoji: emoji, status_text: statusText || null })
        toast.success('Custom status updated')
      }
    },
    [handleChangePresence, updateProfile, toast]
  )

  const roleColorsByUserId = useMemo(() => {
    const map = {}
    for (const m of activeMembers) {
      if (m.role_color) map[m.id] = m.role_color
    }
    return map
  }, [activeMembers])

  const isServerAdmin = useMemo(() => {
    if (!activeCommunity || !user?.id) return false
    if (activeCommunity.owner_id === user.id) return true
    const me = activeMembers.find((m) => m.id === user.id)
    return me?.role === 'owner' || me?.role === 'admin'
  }, [activeCommunity, activeMembers, user?.id])

  const handleServerDeleted = useCallback(
    (communityId) => {
      setCommunities((prev) => prev.filter((c) => c.id !== communityId))
      setConversations((prev) => prev.filter((c) => c.community_id !== communityId))
      setActiveView('home')
      setActiveTarget((prev) =>
        prev?.kind === 'conversation' && prev.conversation?.community_id === communityId
          ? null
          : prev
      )
      setActiveThreadParentId(null)
    },
    []
  )

  const handleLeaveServer = useCallback(
    async (comm) => {
      if (!comm?.id || !user?.id) return
      const { error } = await supabase
        .from('community_members')
        .delete()
        .eq('community_id', comm.id)
        .eq('user_id', user.id)
      if (error) {
        toast.error(error.message || 'Could not leave server')
        return
      }
      toast.info(`Left "${comm.name}"`)
      handleServerDeleted(comm.id)
    },
    [user?.id, toast, handleServerDeleted]
  )

  const handleChannelDeleted = useCallback((channelId) => {
    setConversations((prev) => prev.filter((c) => c.id !== channelId))
    setActiveTarget((prev) =>
      prev?.kind === 'conversation' && prev.conversation?.id === channelId ? null : prev
    )
    setActiveThreadParentId(null)
  }, [])

  const handleLeaveOrDeleteGroup = useCallback(
    async (group) => {
      if (!group?.id || !user?.id) return
      if (group.created_by === user.id) {
        const { error } = await supabase.rpc('delete_channel', {
          p_conversation_id: group.id,
        })
        if (error) {
          toast.error(error.message || 'Could not delete group')
          return
        }
        toast.success(`Deleted "${group.name}"`)
      } else {
        const { error } = await supabase
          .from('conversation_members')
          .delete()
          .eq('conversation_id', group.id)
          .eq('user_id', user.id)
        if (error) {
          toast.error(error.message || 'Could not leave group')
          return
        }
        toast.info(`Left "${group.name}"`)
      }
      handleChannelDeleted(group.id)
    },
    [user?.id, toast, handleChannelDeleted]
  )

  const handleRemoveFriend = useCallback(
    async (friend) => {
      if (!friend?.id || !user?.id) return
      const { error } = await supabase
        .from('friend_requests')
        .delete()
        .or(
          `and(sender_id.eq.${user.id},receiver_id.eq.${friend.id}),and(sender_id.eq.${friend.id},receiver_id.eq.${user.id})`
        )
      if (error) {
        toast.error(error.message || 'Could not remove friend')
        return
      }
      setFriendRequests((prev) =>
        prev.filter(
          (r) =>
            !(
              (r.sender_id === user.id && r.receiver_id === friend.id) ||
              (r.sender_id === friend.id && r.receiver_id === user.id)
            )
        )
      )
      setActiveTarget((prev) =>
        prev?.kind === 'dm' && prev.friend.id === friend.id ? null : prev
      )
      toast.info(`Removed ${friend.username} from friends`)
    },
    [user?.id, toast]
  )

  const handleServerContextMenu = useCallback(
    (e, comm) => {
      e.preventDefault()
      const isOwner = comm.owner_id === user?.id
      setContextMenu({
        isOpen: true,
        x: e.clientX,
        y: e.clientY,
        items: [
          comm.invite_code
            ? {
                label: 'Invite People',
                accent: true,
                icon: UserPlus,
                onClick: () => {
                  navigator.clipboard.writeText(comm.invite_code)
                  toast.success(`Copied invite code: ${comm.invite_code}`)
                },
              }
            : null,
          isOwner
            ? {
                label: 'Server Settings',
                icon: Settings,
                onClick: async () => {
                  await handleSelectCommunity(comm)
                  setIsServerSettingsOpen(true)
                },
              }
            : null,
          { divider: true },
          isOwner
            ? {
                label: 'Delete Server',
                danger: true,
                icon: Trash2,
                onClick: () => setDeleteServerTarget(comm),
              }
            : {
                label: 'Leave Server',
                danger: true,
                icon: LogOut,
                onClick: () => setLeaveServerTarget(comm),
              },
        ].filter(Boolean),
      })
    },
    [user?.id, toast, handleSelectCommunity]
  )

  const handleMessageContextMenu = useCallback(
    (e, msg, helpers = {}) => {
      e.preventDefault()
      const isOwn = msg.sender_id === user?.id
      setContextMenu({
        isOpen: true,
        x: e.clientX,
        y: e.clientY,
        items: [
          {
            label: 'Reply',
            icon: Reply,
            onClick: () => helpers.onReply?.(msg),
          },
          isOwn && msg.text
            ? {
                label: 'Edit Message',
                icon: Pencil,
                onClick: () => helpers.onEdit?.(msg),
              }
            : null,
          {
            label: msg.is_pinned ? 'Unpin Message' : 'Pin Message',
            icon: Pin,
            onClick: () => handleTogglePin(msg),
          },
          {
            label: 'Copy Text',
            icon: Copy,
            disabled: !msg.text,
            onClick: () => {
              if (msg.text) {
                navigator.clipboard.writeText(msg.text)
                toast.success('Copied message text')
              }
            },
          },
          {
            label: 'Copy Message ID',
            icon: Copy,
            onClick: () => {
              navigator.clipboard.writeText(String(msg.id))
              toast.success('Copied message ID')
            },
          },
          isOwn ? { divider: true } : null,
          isOwn
            ? {
                label: 'Delete Message',
                danger: true,
                icon: Trash2,
                onClick: () => handleDeleteMessage(msg),
              }
            : null,
        ].filter(Boolean),
      })
    },
    [user?.id, handleTogglePin, handleDeleteMessage, toast]
  )

  const handleMobileTabSelect = useCallback(
    (tab) => {
      setMobileTab(tab)
      setActiveTarget(null)
      if (tab === 'messages') {
        setActiveView('home')
      } else if (tab === 'calls') {
        setActiveView('calls')
      } else if (tab === 'servers') {
        if ((activeView === 'home' || activeView === 'calls') && communities.length > 0) {
          handleSelectCommunity(communities[0])
        }
      }
    },
    [activeView, communities, handleSelectCommunity]
  )

  const { callLogs, activeCall, startCall } = useCall()
  const { currentHuddle } = useHuddle()

  useEffect(() => {
    if (currentHuddle?.conversation?.id) {
      incrementDailyQuest('huddle_join', 1)
    }
  }, [currentHuddle?.conversation?.id, incrementDailyQuest])

  const questStats = useMemo(() => {
    const uid = user?.id
    const ownDmCount = dmMessages.filter((m) => m.sender_id === uid).length
    const ownChCount = channelMessages.filter((m) => m.sender_id === uid).length
    const ownLastDmCount = Object.values(lastMessages).filter((m) => m?.sender_id === uid).length
    const ownLastConvCount = Object.values(convLastMessages).filter((m) => m?.sender_id === uid).length
    const sentCount = Math.max(ownDmCount + ownChCount, ownLastDmCount + ownLastConvCount)
    const ownStoriesCount = stories.filter((s) => s.user_id === uid).length
    const hasUsedVoice = Boolean(activeCall || currentHuddle || callLogs?.length > 0)
    return {
      sentCount,
      friendsCount: friends.length,
      communitiesCount: communities.length,
      ownStoriesCount,
      hasUsedVoice,
    }
  }, [
    user?.id,
    dmMessages,
    channelMessages,
    lastMessages,
    convLastMessages,
    stories,
    activeCall,
    currentHuddle,
    callLogs,
    friends.length,
    communities.length,
  ])

  const claimableQuestsCount = useMemo(() => {
    return userDailyQuests.filter((uq) => uq.status === 'completed').length
  }, [userDailyQuests])

  const displayedMessages =
    activeTarget?.kind === 'dm' ? dmMessages : topLevelChannelMessages

  const isMobileChatOpen = Boolean(activeTarget)

  return (
    <div className="h-[100dvh] w-screen overflow-hidden bg-[var(--bg-base)] text-zinc-100 flex flex-col md:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-3 focus:py-2 focus:rounded-[4px] focus:bg-[var(--accent)] focus:text-white focus:text-xs focus:font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        Skip to main content
      </a>
      <ConnectionBanner realtimeStatus={realtimeStatus} />
      {preferences.streamerMode && (
        <div className="w-full px-3 py-1 bg-[var(--accent)] text-white text-[11px] font-semibold text-center shrink-0">
          Streamer Mode Enabled — Emails, invite codes, and notifications are masked
        </div>
      )}

      <div className="flex-1 min-h-0 flex w-full overflow-hidden">
        <div
          className={`${
            isMobileChatOpen || mobileTab !== 'servers' ? 'hidden md:flex' : 'flex'
          } h-full shrink-0`}
        >
          <NavRail
            communities={communities}
            activeView={activeView}
            onSelectHome={() => {
              setActiveView('home')
              setMobileTab('messages')
            }}
            onSelectCalls={() => {
              setActiveView('calls')
              setMobileTab('calls')
            }}
            onSelectCommunity={(comm) => {
              setMobileTab('servers')
              handleSelectCommunity(comm)
            }}
            onOpenCommunityModal={() => setIsCommunityModalOpen(true)}
            onOpenDownloadModal={() => setIsDownloadModalOpen(true)}
            onOpenQuestsModal={() => setIsQuestsModalOpen(true)}
            claimableQuestsCount={claimableQuestsCount}
            onServerContextMenu={handleServerContextMenu}
            homeBadgeCount={totalHomeBadge}
          />
        </div>

        {!isMobileChatOpen && mobileTab === 'you' ? (
          <MobileYouTab
            profile={profile}
            onChangePresence={handleChangePresence}
            onOpenSettings={() => setIsProfileSettingsOpen(true)}
            onOpenQuestsModal={() => setIsQuestsModalOpen(true)}
            onOpenDownloadModal={() => setIsDownloadModalOpen(true)}
          />
        ) : (
          <Sidebar
            activeView={activeView}
            activeCommunity={activeCommunity}
            currentUserId={user?.id}
            profile={profile}
            profilesById={profilesById}
            friends={friends}
            groups={groups}
            channels={communityChannels}
            stories={stories}
            viewedStoryIds={viewedStoryIds}
            activeTarget={activeTarget}
            onSelectFriend={handleSelectFriend}
            onSelectConversation={handleSelectConversation}
            onlineUserIds={onlineUserIds}
            unreadCounts={unreadCounts}
            lastMessages={lastMessages}
            convUnreadCounts={convUnreadCounts}
            convLastMessages={convLastMessages}
            pendingRequestsCount={incomingPendingRequests.length}
            draftVersion={draftVersion}
            onOpenAddFriend={() => setIsAddFriendOpen(true)}
            onOpenServerSettings={() => setIsServerSettingsOpen(true)}
            onOpenDeleteServer={(comm) => setDeleteServerTarget(comm)}
            onLeaveServer={(comm) => setLeaveServerTarget(comm)}
            onEditChannel={(ch) => setEditingChannel(ch)}
            isServerAdmin={isServerAdmin}
            onChangePresence={handleChangePresence}
            onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
            onOpenCreateChannel={(chType = 'text') => {
              setCreateChannelType(chType)
              setIsCreateChannelOpen(true)
            }}
            onOpenSearch={() => setIsSearchOpen(true)}
            onOpenCreateStory={() => setIsCreateStoryOpen(true)}
            onOpenStoryGroup={(group) => setActiveStoryGroup(group)}
            onOpenProfileSettings={() => setIsProfileSettingsOpen(true)}
            onOpenSelfFullProfile={() => setFullProfileMember(profile)}
            activitiesByUserId={activitiesByUserId}
            homeSection={homeSection}
            onSelectHomeSection={(sec) => {
              setActiveView('home')
              setActiveTarget(null)
              setHomeSection(sec)
            }}
            onOpenInbox={() => setIsInboxOpen(true)}
            claimableQuestsCount={claimableQuestsCount}
            isOpenMobile={!isMobileChatOpen}
            isMobileServersTab={mobileTab === 'servers'}
            onCloseMobile={() => setSidebarOpenMobile(false)}
          />
        )}

        <div className={`${isMobileChatOpen ? 'flex' : 'hidden md:flex'} flex-1 min-w-0 h-full`}>
          {activeView === 'home' && !activeTarget ? (
            <Suspense fallback={<div className="flex-1 bg-[var(--bg-canvas)]" />}>
              {homeSection === 'quests' ? (
                <QuestsPage
                  dailyQuests={dailyQuests}
                  userDailyQuests={userDailyQuests}
                  dailyBonusClaimed={dailyBonusClaimed}
                  onRefreshQuests={fetchQuestsData}
                  onOpenShop={() => setHomeSection('shop')}
                />
              ) : homeSection === 'shop' ? (
                <ShopPage
                  shopItems={shopItems}
                  unlockedCosmetics={unlockedCosmetics}
                  onRefreshShop={fetchQuestsData}
                  onGoToQuests={() => setHomeSection('quests')}
                />
              ) : (
                <FriendsPage
                  friends={friends}
                  friendRequests={friendRequests}
                  onlineUserIds={onlineUserIds}
                  activitiesByUserId={activitiesByUserId}
                  profilesById={profilesById}
                  onSelectFriend={handleSelectFriend}
                  onStartCall={(friend, type) => startCall(friend, type)}
                  onAcceptRequest={async (req) => {
                    await supabase.from('friend_requests').update({ status: 'accepted' }).eq('id', req.id)
                    await fetchFriendRequests()
                    incrementDailyQuest('social_action', 1)
                  }}
                  onRejectRequest={async (req) => {
                    await supabase.from('friend_requests').update({ status: 'rejected' }).eq('id', req.id)
                    await fetchFriendRequests()
                  }}
                  onRefreshRequests={() => {
                    fetchFriendRequests()
                    incrementDailyQuest('social_action', 1)
                  }}
                />
              )}
            </Suspense>
          ) : (
            <ChatWindow
              currentUserId={user?.id}
              activeTarget={activeTarget}
              messages={displayedMessages}
              loadingMessages={loadingMessages}
              loadingOlder={loadingOlder}
              hasMoreMessages={hasMoreMessages}
              onLoadOlder={handleLoadOlder}
              isFriendOnline={
                activeTarget?.kind === 'dm' ? onlineUserIds.has(activeTarget.friend.id) : false
              }
              isFriendTyping={isFriendTyping}
              profilesById={profilesById}
              reactionsByMessageId={reactionsByMessageId}
              replyCountsByMessageId={replyCountsByMessageId}
              mentionCandidates={activeMembers}
              memberCount={activeMembers.length}
              showMemberList={showMemberList}
              onToggleMemberList={() => setShowMemberList((s) => !s)}
              roleColorsByUserId={roleColorsByUserId}
              polls={polls}
              pollVotesByPollId={pollVotesByPollId}
              bookmarks={bookmarks}
              onOpenProfile={(member) => setPopoutMember(member)}
              onSendMessage={async (...args) => {
                await handleSendMessage(...args)
                incrementDailyQuest('message_sent', 1)
                if (activeTarget?.kind === 'dm') incrementDailyQuest('social_action', 1)
              }}
              onRetryMessage={handleRetryMessage}
              onTyping={handleTyping}
              onToggleReaction={async (...args) => {
                await handleToggleReaction(...args)
                incrementDailyQuest('reaction_add', 1)
              }}
              onOpenThread={(msg) => setActiveThreadParentId(msg.id)}
              onTogglePin={handleTogglePin}
              onEditMessage={handleEditMessage}
              onDeleteMessage={handleDeleteMessage}
              onForwardMessage={(msg) => setForwardMessage(msg)}
              onOpenPollModal={() => setIsPollModalOpen(true)}
              onTogglePollVote={async (...args) => {
                await handleTogglePollVote(...args)
                incrementDailyQuest('poll_action', 1)
              }}
              onAddBookmark={handleAddBookmark}
              onDeleteBookmark={handleDeleteBookmark}
              onOpenServerSettings={() => setIsServerSettingsOpen(true)}
              onLeaveOrDeleteGroup={(group) => setLeaveGroupTarget(group)}
              onRemoveFriend={(friend) => setRemoveFriendTarget(friend)}
              onMessageContextMenu={handleMessageContextMenu}
              onSlashCommand={handleSlashCommand}
              onDraftChange={() => setDraftVersion((v) => v + 1)}
              onOpenSearch={() => setIsSearchOpen(true)}
              onToggleSidebar={() => setSidebarOpenMobile((s) => !s)}
              onMobileBack={() => setActiveTarget(null)}
            />
          )}
        </div>

        <AnimatePresence>
          {activeTarget?.kind === 'conversation' && activeThreadParent && (
            <ThreadPanel
              parentMessage={activeThreadParent}
              replies={threadReplies}
              currentUserId={user?.id}
              profilesById={profilesById}
              reactionsByMessageId={reactionsByMessageId}
              mentionCandidates={activeMembers}
              onClose={() => setActiveThreadParentId(null)}
              onSendReply={async (...args) => {
                await handleSendReply(...args)
                incrementDailyQuest('thread_reply', 1)
              }}
              onToggleReaction={handleToggleReaction}
              onEditMessage={handleEditMessage}
              onDeleteMessage={handleDeleteMessage}
            />
          )}
        </AnimatePresence>

        {activeTarget?.kind === 'conversation' &&
          showMemberList &&
          !activeThreadParent && (
            <MemberList
              members={activeMembers}
              onlineUserIds={onlineUserIds}
              activitiesByUserId={activitiesByUserId}
              onSelectMember={(member) => setPopoutMember(member)}
              onClose={() => setShowMemberList(false)}
            />
          )}
      </div>

      {!isMobileChatOpen && (
        <MobileBottomNav
          activeTab={mobileTab}
          onSelectTab={handleMobileTabSelect}
          profile={profile}
          unreadDmCount={totalHomeBadge}
        />
      )}

      <Suspense fallback={null}>
        <UserProfilePopout
          member={popoutMember}
          isOnline={popoutMember ? onlineUserIds.has(popoutMember.id) : false}
          activity={popoutMember ? activitiesByUserId[popoutMember.id] : null}
          isSelf={popoutMember?.id === user?.id}
          onClose={() => setPopoutMember(null)}
          onOpenFullProfile={(member) => {
            setPopoutMember(null)
            setFullProfileMember(member)
          }}
          onQuickMessage={async (member, text) => {
            await handleSelectFriend(member)
            await supabase.from('messages').insert({
              sender_id: user.id,
              receiver_id: member.id,
              text,
            })
            incrementDailyQuest('message_sent', 1)
            incrementDailyQuest('social_action', 1)
          }}
        />
        <AddFriendModal
        isOpen={isAddFriendOpen}
        onClose={() => setIsAddFriendOpen(false)}
        currentUserId={user?.id}
        friends={friends}
        friendRequests={friendRequests}
        incomingPendingRequests={incomingPendingRequests}
        onRequestsChanged={fetchFriendRequests}
        onRemoveFriend={(friend) => setRemoveFriendTarget(friend)}
      />

      <CommunityModal
        isOpen={isCommunityModalOpen}
        onClose={() => setIsCommunityModalOpen(false)}
        currentUserId={user?.id}
        onCommunityJoined={async (comm) => {
          await fetchCommunities()
          await fetchConversationsAndReads()
          setActiveView(comm.id)
        }}
      />

      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        currentUserId={user?.id}
        friends={friends}
        onGroupCreated={async (conv) => {
          await fetchConversationsAndReads()
          handleSelectConversation(conv)
        }}
      />

      <CreateChannelModal
        isOpen={isCreateChannelOpen}
        onClose={() => setIsCreateChannelOpen(false)}
        communityId={activeView !== 'home' ? activeView : null}
        currentUserId={user?.id}
        initialChannelType={createChannelType}
        onChannelCreated={async (chan) => {
          await fetchConversationsAndReads()
          if (chan.channel_type !== 'voice') {
            handleSelectConversation(chan)
          }
        }}
      />

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        currentUserId={user?.id}
        friends={friends}
        groups={groups}
        channels={allChannels}
        profilesById={profilesById}
        onSelectFriend={handleSelectFriend}
        onSelectConversation={handleSelectConversation}
      />

      <ForwardModal
        isOpen={Boolean(forwardMessage)}
        onClose={() => setForwardMessage(null)}
        message={forwardMessage}
        friends={friends}
        groups={groups}
        channels={allChannels}
        onForward={handleForwardToTarget}
      />

      <CreatePollModal
        isOpen={isPollModalOpen}
        onClose={() => setIsPollModalOpen(false)}
        onCreatePoll={handleCreatePoll}
      />

      <ServerSettingsModal
        isOpen={isServerSettingsOpen}
        onClose={() => setIsServerSettingsOpen(false)}
        community={activeCommunity}
        conversation={activeTarget?.kind === 'conversation' ? activeTarget.conversation : null}
        members={activeMembers}
        roles={serverRoles}
        currentUserId={user?.id}
        onServerDeleted={handleServerDeleted}
        onRefresh={async () => {
          await fetchCommunities()
          await fetchConversationsAndReads()
          if (activeView !== 'home' && activeView !== 'calls') {
            await fetchServerRoles(activeView)
          }
          if (activeTarget?.kind === 'conversation') {
            await handleSelectConversation(activeTarget.conversation)
          }
        }}
      />

      <EditChannelModal
        isOpen={Boolean(editingChannel)}
        onClose={() => setEditingChannel(null)}
        channel={editingChannel}
        onUpdated={fetchConversationsAndReads}
        onDeleted={handleChannelDeleted}
      />

      <DeleteConfirmModal
        isOpen={Boolean(deleteServerTarget)}
        onClose={() => setDeleteServerTarget(null)}
        title={`Delete '${deleteServerTarget?.name || ''}'`}
        description={`Are you sure you want to delete ${deleteServerTarget?.name || 'this server'}? This action cannot be undone and will permanently delete all channels and messages.`}
        requireTypedName={deleteServerTarget?.name || ''}
        confirmLabel="Delete Server"
        onConfirm={async () => {
          if (!deleteServerTarget?.id) return
          const { error } = await supabase.rpc('delete_community', {
            p_community_id: deleteServerTarget.id,
          })
          if (error) {
            toast.error(error.message || 'Could not delete server')
            throw error
          }
          toast.success(`Deleted "${deleteServerTarget.name}"`)
          handleServerDeleted(deleteServerTarget.id)
        }}
      />

      <DeleteConfirmModal
        isOpen={Boolean(leaveServerTarget)}
        onClose={() => setLeaveServerTarget(null)}
        title={`Leave '${leaveServerTarget?.name || ''}'`}
        description={`Are you sure you want to leave ${leaveServerTarget?.name || 'this server'}? You won't be able to rejoin without an invite code.`}
        confirmLabel="Leave Server"
        onConfirm={() => handleLeaveServer(leaveServerTarget)}
      />

      <DeleteConfirmModal
        isOpen={Boolean(leaveGroupTarget)}
        onClose={() => setLeaveGroupTarget(null)}
        title={
          leaveGroupTarget?.created_by === user?.id
            ? `Delete '${leaveGroupTarget?.name || 'Group'}'`
            : `Leave '${leaveGroupTarget?.name || 'Group'}'`
        }
        description={
          leaveGroupTarget?.created_by === user?.id
            ? `Permanently delete ${leaveGroupTarget?.name || 'this group'} and all its messages?`
            : `Leave ${leaveGroupTarget?.name || 'this group'}?`
        }
        confirmLabel={leaveGroupTarget?.created_by === user?.id ? 'Delete Group' : 'Leave Group'}
        onConfirm={() => handleLeaveOrDeleteGroup(leaveGroupTarget)}
      />

      <DeleteConfirmModal
        isOpen={Boolean(removeFriendTarget)}
        onClose={() => setRemoveFriendTarget(null)}
        title={`Remove '${removeFriendTarget?.username || 'Friend'}'`}
        description={`Are you sure you want to remove ${removeFriendTarget?.username || 'this user'} from your friends? You won't be able to send DMs until you add them again.`}
        confirmLabel="Remove Friend"
        onConfirm={() => handleRemoveFriend(removeFriendTarget)}
      />

      <ContextMenu
        isOpen={contextMenu.isOpen}
        x={contextMenu.x}
        y={contextMenu.y}
        items={contextMenu.items}
        onClose={() => setContextMenu((prev) => ({ ...prev, isOpen: false }))}
      />

      <CreateStoryModal
        isOpen={isCreateStoryOpen}
        onClose={() => setIsCreateStoryOpen(false)}
        currentUserId={user?.id}
        onStoryCreated={() => {
          fetchStories()
          incrementDailyQuest('story_action', 1)
        }}
      />

      <SettingsOverlay
        isOpen={isProfileSettingsOpen}
        onClose={() => setIsProfileSettingsOpen(false)}
        userId={user?.id}
        profile={profile}
        onUpdateProfile={updateProfile}
        onSignOut={signOut}
        unlockedCosmetics={unlockedCosmetics}
        onOpenQuestsPage={() => {
          setActiveView('home')
          setActiveTarget(null)
          setHomeSection('quests')
        }}
      />

      <UserProfileModal
        isOpen={Boolean(fullProfileMember)}
        member={fullProfileMember}
        isOnline={fullProfileMember ? onlineUserIds.has(fullProfileMember.id) : false}
        activity={fullProfileMember ? activitiesByUserId[fullProfileMember.id] : null}
        isSelf={fullProfileMember?.id === user?.id}
        isFriend={friends.some((f) => f.id === fullProfileMember?.id)}
        isPending={friendRequests.some(
          (r) =>
            r.status === 'pending' &&
            ((r.sender_id === user?.id && r.receiver_id === fullProfileMember?.id) ||
              (r.receiver_id === user?.id && r.sender_id === fullProfileMember?.id))
        )}
        currentUserId={user?.id}
        friends={friends}
        communities={communities}
        onClose={() => setFullProfileMember(null)}
        onMessage={(member) => handleSelectFriend(member)}
        onVoiceCall={(member) => startCall(member, 'voice')}
        onVideoCall={(member) => startCall(member, 'video')}
        onAddFriend={async (member) => {
          await supabase.from('friend_requests').insert({
            sender_id: user.id,
            receiver_id: member.id,
            status: 'pending',
          })
          await fetchFriendRequests()
          toast.success(`Friend request sent to ${member.username}`)
        }}
        onSelectCommunity={(comm) => handleSelectCommunity(comm)}
        onSelectUser={(member) => setFullProfileMember(member)}
      />

      <InboxPopover
        isOpen={isInboxOpen}
        onClose={() => setIsInboxOpen(false)}
        pendingRequests={incomingPendingRequests}
        completedQuests={userDailyQuests.filter((uq) => uq.status === 'completed')}
        unreadConversations={[
          ...friends
            .filter((f) => (unreadCounts[f.id] || 0) > 0)
            .map((f) => ({ id: f.id, label: f.username, count: unreadCounts[f.id], target: { kind: 'dm', friend: f } })),
          ...conversations
            .filter((c) => (convUnreadCounts[c.id] || 0) > 0)
            .map((c) => ({ id: c.id, label: `#${c.name}`, count: convUnreadCounts[c.id], target: { kind: 'conversation', conversation: c } })),
        ]}
        mentions={[]}
        profilesById={profilesById}
        onJumpToConversation={(item) => {
          const target = item.target || item
          if (target.kind === 'dm') handleSelectFriend(target.friend)
          else if (target.kind === 'conversation') handleSelectConversation(target.conversation)
        }}
        onOpenFriends={() => {
          setActiveView('home')
          setActiveTarget(null)
          setHomeSection('friends')
        }}
        onOpenQuests={() => {
          setActiveView('home')
          setActiveTarget(null)
          setHomeSection('quests')
        }}
      />

      <DownloadAppModal
        isOpen={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
      />

      <QuestsModal
        isOpen={isQuestsModalOpen}
        onClose={() => setIsQuestsModalOpen(false)}
        questStats={questStats}
      />

      <StoryViewerModal
        storyGroup={activeStoryGroup}
        currentUserId={user?.id}
        profilesById={profilesById}
        onClose={() => setActiveStoryGroup(null)}
        onStoryViewed={(storyId) => {
          setViewedStoryIds((prev) => new Set([...prev, storyId]))
          incrementDailyQuest('story_action', 1)
        }}
        onDeleteStory={async (storyId) => {
          await supabase.from('stories').delete().eq('id', storyId)
          setStories((prev) => prev.filter((s) => s.id !== storyId))
          setActiveStoryGroup((prev) =>
            prev
              ? { ...prev, stories: prev.stories.filter((s) => s.id !== storyId) }
              : null
          )
        }}
      />

        <IncomingCallModal />
        <ActiveCallModal />
      </Suspense>
    </div>
  )
}

export default function ChatPage() {
  return (
    <CallProvider>
      <HuddleProvider>
        <ChatPageContent />
      </HuddleProvider>
    </CallProvider>
  )
}
