import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import {
  User,
  Palette,
  Shield,
  Link2,
  Laptop,
  Accessibility,
  Mic,
  MessageSquare,
  Bell,
  Keyboard,
  Globe,
  Radio,
  Code2,
  Sparkles,
  LogOut,
  Search,
  X,
  Menu,
  Camera,
  Check,
  Plus,
  Trash2,
  Volume2,
  Video,
  Gamepad2,
  Eye,
  Cpu,
  MessageCircle,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useTheme } from '../../context/ThemeContext'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'
import DecoratedAvatar from '../DecoratedAvatar'
import ProfileEffectOverlay from '../ProfileEffectOverlay'
import { CONNECTION_PLATFORMS } from './ConnectionLogos'
import { NOTIFICATION_SOUNDS, previewNotificationSound } from '../../lib/notifications'
import {
  COSMETIC_BADGES,
  COSMETIC_DECORATIONS,
  COSMETIC_NAMEPLATES,
  PROFILE_EFFECTS,
  getBannerStyle,
  getNameplateCssClass,
} from '../../lib/cosmetics'

const SECTIONS = [
  {
    group: 'USER SETTINGS',
    items: [
      { id: 'account', label: 'Account', icon: User },
      { id: 'profiles', label: 'Profiles', icon: Sparkles },
      { id: 'privacy', label: 'Data & Privacy', icon: Shield },
      { id: 'messaging', label: 'Messaging Permissions', icon: MessageCircle },
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'devices', label: 'Devices & Sessions', icon: Laptop },
    ],
  },
  {
    group: 'EXPERIENCE',
    items: [
      { id: 'voice', label: 'Voice & Video', icon: Mic },
      { id: 'appearance', label: 'Appearance', icon: Palette },
      { id: 'accessibility', label: 'Accessibility', icon: Accessibility },
      { id: 'system', label: 'System', icon: Cpu },
      { id: 'language', label: 'Language & Time', icon: Globe },
    ],
  },
  {
    group: 'GAMES & APPS',
    items: [
      { id: 'games', label: 'Registered Games', icon: Gamepad2 },
      { id: 'activity', label: 'Activity Privacy', icon: Eye },
      { id: 'connections', label: 'Connected Apps', icon: Link2 },
    ],
  },
  {
    group: 'DEVELOPER & REWARDS',
    items: [
      { id: 'inventory', label: 'Quests & Inventory', icon: Sparkles },
      { id: 'advanced', label: 'Developer', icon: Code2 },
    ],
  },
]

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-white/[0.06] last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[var(--text-bright)]">{label}</p>
        {description && <p className="text-xs text-[var(--text-muted)] mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
          checked ? 'bg-[var(--success)]' : 'bg-[var(--bg-base)] border border-white/15'
        }`}
      >
        <span
          className={`block h-4 w-4 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  )
}

export default function SettingsOverlay({
  isOpen,
  onClose,
  userId,
  profile,
  onUpdateProfile,
  onSignOut,
  unlockedCosmetics = [],
  onOpenQuestsPage,
}) {
  const titleId = useId()
  const overlayRef = useRef(null)
  const prevFocusRef = useRef(null)
  const { theme, setTheme } = useTheme()
  const { preferences, savePreferences } = usePreferences()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState('account')
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [saving, setSaving] = useState(false)

  // Draft profile fields
  const [draftProfile, setDraftProfile] = useState({})
  // Draft preferences
  const [draftPrefs, setDraftPrefs] = useState(preferences)

  // Account security state
  const [newPassword, setNewPassword] = useState('')
  const [customGameInput, setCustomGameInput] = useState('')
  const [connectingPlatform, setConnectingPlatform] = useState(null)
  const [connectHandle, setConnectHandle] = useState('')
  const [connectUrl, setConnectUrl] = useState('')
  const [updatingPassword, setUpdatingPassword] = useState(false)
  const [identities, setIdentities] = useState([])

  // Voice & Video testing state
  const [mediaDevices, setMediaDevices] = useState([])
  const [micTesting, setMicTesting] = useState(false)
  const [micLevel, setMicLevel] = useState(0)
  const [camPreviewOn, setCamPreviewOn] = useState(false)
  const micStreamRef = useRef(null)
  const micRafRef = useRef(null)
  const camStreamRef = useRef(null)
  const camVideoRef = useRef(null)
  const avatarInputRef = useRef(null)
  const bannerInputRef = useRef(null)

  const buildProfileSnapshot = (p) => ({
    username: p?.username || '',
    pronouns: p?.pronouns || '',
    bio: p?.bio || '',
    avatar: p?.avatar || '',
    banner_color: p?.banner_color || '#18181b',
    banner_url: p?.banner_url || '',
    status_emoji: p?.status_emoji || '',
    status_text: p?.status_text || '',
    avatar_decoration: p?.avatar_decoration || p?.equipped_frame || '',
    profile_effect: p?.profile_effect || '',
    nameplate_style: p?.nameplate_style || '',
    equipped_badges: Array.isArray(p?.equipped_badges) ? p.equipped_badges : [],
    custom_links: Array.isArray(p?.custom_links) ? p.custom_links : [],
  })

  useEffect(() => {
    if (!isOpen) return
    setDraftProfile(buildProfileSnapshot(profile))
    setDraftPrefs(preferences)
    setConfirmLogout(false)
  }, [isOpen, profile, preferences])

  // Load linked OAuth identities when opening
  useEffect(() => {
    if (!isOpen) return
    supabase.auth.getUser().then(({ data }) => {
      setIdentities(data?.user?.identities || [])
    })
  }, [isOpen])

  // Enumerate media devices when Voice & Video tab is open
  useEffect(() => {
    if (!isOpen || activeTab !== 'voice' || !navigator.mediaDevices?.enumerateDevices) return
    navigator.mediaDevices.enumerateDevices().then(setMediaDevices).catch(() => {})
  }, [isOpen, activeTab])

  // Stop mic/camera tests on close or tab change
  const stopVoiceTests = () => {
    if (micRafRef.current) cancelAnimationFrame(micRafRef.current)
    micRafRef.current = null
    micStreamRef.current?.getTracks().forEach((t) => t.stop())
    micStreamRef.current = null
    setMicTesting(false)
    setMicLevel(0)
    camStreamRef.current?.getTracks().forEach((t) => t.stop())
    camStreamRef.current = null
    setCamPreviewOn(false)
  }

  useEffect(() => {
    if (!isOpen || activeTab !== 'voice') {
      stopVoiceTests()
    }
  }, [isOpen, activeTab])

  // Focus management + Escape + Body scroll lock
  useEffect(() => {
    if (!isOpen) return
    prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        if (confirmLogout) {
          setConfirmLogout(false)
        } else {
          onClose?.()
        }
        return
      }
      if (e.key === 'Tab' && overlayRef.current) {
        const focusables = Array.from(overlayRef.current.querySelectorAll(FOCUSABLE_SELECTOR))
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
      stopVoiceTests()
      prevFocusRef.current?.focus?.({ preventScroll: true })
    }
  }, [isOpen, confirmLogout, onClose])

  const initialProfileSnap = useMemo(() => buildProfileSnapshot(profile), [profile])
  const isDirty = useMemo(() => {
    return (
      JSON.stringify(draftProfile) !== JSON.stringify(initialProfileSnap) ||
      JSON.stringify(draftPrefs) !== JSON.stringify(preferences)
    )
  }, [draftProfile, initialProfileSnap, draftPrefs, preferences])

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return SECTIONS
    return SECTIONS.map((sec) => ({
      ...sec,
      items: sec.items.filter((i) => i.label.toLowerCase().includes(q)),
    })).filter((sec) => sec.items.length > 0)
  }, [searchQuery])

  const unlockedSet = useMemo(() => {
    const ids = new Set(profile?.unlocked_cosmetics || [])
    for (const c of unlockedCosmetics) ids.add(c.cosmetic_id)
    return ids
  }, [profile?.unlocked_cosmetics, unlockedCosmetics])

  const handleSaveAll = async () => {
    setSaving(true)
    try {
      await onUpdateProfile({
        username: draftProfile.username.trim() || profile?.username,
        pronouns: draftProfile.pronouns.trim() || null,
        bio: draftProfile.bio,
        avatar: draftProfile.avatar || null,
        banner_color: draftProfile.banner_color,
        banner_url: draftProfile.banner_url || null,
        status_emoji: draftProfile.status_emoji || null,
        status_text: draftProfile.status_text || null,
        avatar_decoration: draftProfile.avatar_decoration || null,
        equipped_frame: draftProfile.avatar_decoration || null,
        profile_effect: draftProfile.profile_effect || null,
        nameplate_style: draftProfile.nameplate_style || null,
        equipped_badges: draftProfile.equipped_badges || [],
        custom_links: draftProfile.custom_links,
      })
      await savePreferences(draftPrefs)
      toast.success('Settings saved')
    } catch (err) {
      toast.error(err?.message || 'Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  const handleReset = () => {
    setDraftProfile(initialProfileSnap)
    setDraftPrefs(preferences)
  }

  const handleUploadImage = async (file, bucket, field) => {
    if (!file || !userId) return
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5 MB')
      return
    }
    try {
      const ext = file.name.split('.').pop() || 'png'
      const path = `${userId}/${field}-${Date.now()}.${ext}`
      const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: true })
      if (error) throw error
      const { data } = supabase.storage.from(bucket).getPublicUrl(path)
      setDraftProfile((prev) => ({ ...prev, [field]: data.publicUrl }))
      toast.success('Image uploaded — click Save Changes to apply')
    } catch (err) {
      toast.error(err?.message || 'Upload failed')
    }
  }

  const handleToggleMicTest = async () => {
    if (micTesting) {
      stopVoiceTests()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio:
          draftPrefs.inputDeviceId && draftPrefs.inputDeviceId !== 'default'
            ? { deviceId: { exact: draftPrefs.inputDeviceId } }
            : true,
      })
      micStreamRef.current = stream
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      const ctx = new AudioCtx()
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      src.connect(analyser)
      const data = new Uint8Array(analyser.frequencyBinCount)
      setMicTesting(true)
      const tick = () => {
        analyser.getByteFrequencyData(data)
        const avg = data.reduce((a, b) => a + b, 0) / data.length
        setMicLevel(Math.min(100, Math.round((avg / 128) * 100)))
        micRafRef.current = requestAnimationFrame(tick)
      }
      tick()
    } catch {
      toast.error('Microphone access denied or unavailable')
    }
  }

  const handleToggleCamPreview = async () => {
    if (camPreviewOn) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop())
      camStreamRef.current = null
      setCamPreviewOn(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video:
          draftPrefs.cameraDeviceId && draftPrefs.cameraDeviceId !== 'default'
            ? { deviceId: { exact: draftPrefs.cameraDeviceId } }
            : true,
      })
      camStreamRef.current = stream
      setCamPreviewOn(true)
      setTimeout(() => {
        if (camVideoRef.current) camVideoRef.current.srcObject = stream
      }, 50)
    } catch {
      toast.error('Camera access denied or unavailable')
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }
    setUpdatingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setNewPassword('')
      toast.success('Password updated successfully')
    } catch (err) {
      toast.error(err?.message || 'Could not update password')
    } finally {
      setUpdatingPassword(false)
    }
  }

  const maskEmail = (email) => {
    if (!email) return '—'
    if (!draftPrefs.streamerMode) return email
    const [u, d] = email.split('@')
    return `${u.slice(0, 2)}••••@${d || '•••'}`
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          ref={overlayRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-[100] bg-[var(--bg-base)] text-[var(--text-normal)] flex flex-col md:flex-row overflow-hidden"
        >
          {/* Mobile top header */}
          <div className="md:hidden flex items-center justify-between px-4 py-3 bg-[var(--bg-surface)] border-b border-white/[0.06] shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((o) => !o)}
              aria-label="Toggle settings menu"
              className="p-2 rounded-[4px] bg-[var(--bg-elevated)] text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <h1 id={titleId} className="text-sm font-bold text-[var(--text-bright)]">
              User Settings
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="p-2 rounded-full border border-white/15 text-[var(--text-muted)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Left Sidebar (240px desktop) */}
          <aside
            className={`${
              mobileNavOpen ? 'flex' : 'hidden md:flex'
            } w-full md:w-[240px] shrink-0 bg-[var(--bg-dock)] border-r border-white/[0.06] flex-col justify-between p-4 overflow-y-auto`}
          >
            <div className="space-y-4">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Settings"
                  aria-label="Search settings"
                  className="w-full pl-8 pr-3 py-1.5 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] placeholder-[var(--text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                />
              </div>

              <nav aria-label="Settings categories" className="space-y-4">
                {filteredSections.map((sec) => (
                  <div key={sec.group} className="space-y-0.5">
                    <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      {sec.group}
                    </p>
                    {sec.items.map((item) => {
                      const Icon = item.icon
                      const active = activeTab === item.id
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id)
                            setMobileNavOpen(false)
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-[4px] text-[13px] flex items-center gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                            active
                              ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)] font-semibold'
                              : 'text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)] hover:text-[var(--text-bright)]'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      )
                    })}
                  </div>
                ))}
              </nav>
            </div>

            <div className="pt-4 mt-4 border-t border-white/[0.06] space-y-2">
              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="w-full px-2.5 py-1.5 rounded-[4px] text-[13px] font-medium text-[var(--danger)] hover:bg-[var(--danger)]/15 flex items-center justify-between transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <span>Log Out</span>
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="px-2.5 text-[10px] font-mono text-[var(--text-muted)]">Kord v1.0.5 · Production</p>
            </div>
          </aside>

          {/* Right Content Pane */}
          <div className="flex-1 min-w-0 overflow-y-auto relative bg-[var(--bg-surface)]">
            {/* Floating circular ESC close button */}
            <div className="hidden md:flex flex-col items-center gap-1 fixed top-6 right-8 z-20">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings (Escape)"
                className="h-9 w-9 rounded-full border-2 border-[var(--text-muted)]/50 text-[var(--text-muted)] hover:text-[var(--text-bright)] hover:border-[var(--text-bright)] flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-[10px] font-bold tracking-wider text-[var(--text-muted)]">ESC</span>
            </div>

            <div className="max-w-[740px] mx-auto px-5 md:px-10 py-8 pb-28 space-y-6">
              {activeTab === 'account' && (
                <div className="space-y-6">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">My Account</h2>
                  <div className="rounded-[8px] overflow-hidden bg-[var(--bg-base)] border border-white/[0.06]">
                    <div
                      className="h-24"
                      style={getBannerStyle(profile?.equipped_banner, draftProfile.banner_color, draftProfile.banner_url)}
                    />
                    <div className="px-5 pb-5">
                      <div className="flex items-end justify-between -mt-8 mb-4">
                        <div className="flex items-end gap-3">
                          <DecoratedAvatar
                            src={draftProfile.avatar}
                            username={draftProfile.username}
                            decorationId={draftProfile.avatar_decoration}
                            sizeClass="h-16 w-16"
                            textClass="text-lg"
                            borderClass="border-4 border-[var(--bg-base)]"
                          />
                          <div>
                            <p className="text-base font-bold text-[var(--text-bright)]">{draftProfile.username}</p>
                            {draftProfile.pronouns && (
                              <p className="text-xs text-[var(--text-muted)]">{draftProfile.pronouns}</p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('profiles')}
                          className="px-3 py-1.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          Edit User Profile
                        </button>
                      </div>

                      <div className="p-4 rounded-[6px] bg-[var(--bg-surface)] space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <div>
                            <p className="uppercase font-bold text-[var(--text-muted)] text-[10px]">Username</p>
                            <p className="text-[var(--text-bright)] mt-0.5">{draftProfile.username}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveTab('profiles')}
                            className="px-2.5 py-1 rounded bg-[var(--bg-elevated)] text-[var(--text-normal)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          >
                            Edit
                          </button>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <div>
                            <p className="uppercase font-bold text-[var(--text-muted)] text-[10px]">Email</p>
                            <p className="text-[var(--text-bright)] mt-0.5">{maskEmail(profile?.email)}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleChangePassword} className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
                    <h3 className="text-sm font-bold text-[var(--text-bright)]">Password &amp; Authentication</h3>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="password"
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (min 6 characters)"
                        className="flex-1 px-3 py-2 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      />
                      <button
                        type="submit"
                        disabled={updatingPassword || !newPassword}
                        className="px-4 py-2 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        {updatingPassword ? 'Updating...' : 'Change Password'}
                      </button>
                    </div>
                  </form>

                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-[var(--danger)]/30 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-bright)]">Sign Out All Devices</p>
                      <p className="text-xs text-[var(--text-muted)]">Revoke all active Kord sessions everywhere.</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await supabase.auth.signOut({ scope: 'global' })
                        onClose?.()
                      }}
                      className="px-3 py-1.5 rounded-[4px] border border-[var(--danger)] text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      Sign Out All
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'profiles' && (
                <div className="space-y-6">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Profiles</h2>
                  <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-6 items-start">
                    <div className="space-y-4">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                          Display Name
                        </label>
                        <input
                          type="text"
                          value={draftProfile.username || ''}
                          onChange={(e) => setDraftProfile((p) => ({ ...p, username: e.target.value }))}
                          className="w-full px-3 py-2 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                          Pronouns
                        </label>
                        <input
                          type="text"
                          maxLength={32}
                          value={draftProfile.pronouns || ''}
                          onChange={(e) => setDraftProfile((p) => ({ ...p, pronouns: e.target.value }))}
                          placeholder="e.g. they/them"
                          className="w-full px-3 py-2 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                          About Me
                        </label>
                        <textarea
                          rows={3}
                          maxLength={190}
                          value={draftProfile.bio || ''}
                          onChange={(e) => setDraftProfile((p) => ({ ...p, bio: e.target.value }))}
                          placeholder="Tell people about yourself..."
                          className="w-full px-3 py-2 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] resize-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleUploadImage(e.target.files?.[0], 'avatars', 'avatar')}
                        />
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Upload Avatar</span>
                        </button>

                        <input
                          ref={bannerInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleUploadImage(e.target.files?.[0], 'avatars', 'banner_url')}
                        />
                        <button
                          type="button"
                          onClick={() => bannerInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-[4px] bg-[var(--bg-base)] border border-white/10 text-[var(--text-normal)] hover:text-white text-xs font-medium inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <span>Upload Banner</span>
                        </button>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                          Banner Color
                        </label>
                        <input
                          type="color"
                          value={draftProfile.banner_color || '#18181b'}
                          onChange={(e) => setDraftProfile((p) => ({ ...p, banner_color: e.target.value, banner_url: '' }))}
                          className="h-9 w-16 rounded cursor-pointer bg-transparent border border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                          Avatar Decoration
                        </label>
                        <select
                          value={draftProfile.avatar_decoration || ''}
                          onChange={(e) => setDraftProfile((p) => ({ ...p, avatar_decoration: e.target.value }))}
                          className="w-full px-3 py-2 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <option value="">None</option>
                          {COSMETIC_DECORATIONS.filter((f) => unlockedSet.has(f.id)).map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                          Nameplate Style
                        </label>
                        <select
                          value={draftProfile.nameplate_style || ''}
                          onChange={(e) => setDraftProfile((p) => ({ ...p, nameplate_style: e.target.value }))}
                          className="w-full px-3 py-2 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <option value="">Default</option>
                          {COSMETIC_NAMEPLATES.filter((n) => unlockedSet.has(n.id)).map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                          Profile Effect
                        </label>
                        <select
                          value={draftProfile.profile_effect || ''}
                          onChange={(e) => setDraftProfile((p) => ({ ...p, profile_effect: e.target.value }))}
                          className="w-full px-3 py-2 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <option value="">None</option>
                          {PROFILE_EFFECTS.filter((ef) => unlockedSet.has(ef.id)).map((ef) => (
                            <option key={ef.id} value={ef.id}>
                              {ef.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Live Profile Card Preview */}
                    <div className="rounded-[8px] overflow-hidden bg-[var(--bg-base)] border border-white/[0.08] shadow-xl relative">
                      <ProfileEffectOverlay effectId={draftProfile.profile_effect} />
                      <div
                        className="h-20"
                        style={getBannerStyle(profile?.equipped_banner, draftProfile.banner_color, draftProfile.banner_url)}
                      />
                      <div className="px-4 pb-4 relative z-20">
                        <div className="-mt-8 mb-2 inline-block">
                          <DecoratedAvatar
                            src={draftProfile.avatar}
                            username={draftProfile.username}
                            decorationId={draftProfile.avatar_decoration}
                            sizeClass="h-14 w-14"
                            textClass="text-sm"
                            borderClass="border-4 border-[var(--bg-base)]"
                          />
                        </div>
                        <p className={`text-sm font-bold text-[var(--text-bright)] ${getNameplateCssClass(draftProfile.nameplate_style)}`}>
                          {draftProfile.username || 'Username'}
                        </p>
                        {draftProfile.pronouns && <p className="text-[11px] text-[var(--text-muted)]">{draftProfile.pronouns}</p>}
                        {draftProfile.status_text && (
                          <p className="text-xs text-[var(--text-normal)] mt-1">
                            {draftProfile.status_emoji} {draftProfile.status_text}
                          </p>
                        )}
                        <p className="text-xs text-[var(--text-muted)] mt-2 whitespace-pre-wrap">
                          {draftProfile.bio || 'No bio yet.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'privacy' && (
                <div className="space-y-5">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Data &amp; Privacy</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Profile Privacy
                    </p>
                    <div className="space-y-2">
                      {[
                        {
                          id: 'friends_servers',
                          label: 'Friends & Servers',
                          desc: 'Your full profile is visible to friends and any server you join.',
                        },
                        {
                          id: 'friends',
                          label: 'Friends Only',
                          desc: 'Your full profile is visible to friends; server members see a limited version.',
                        },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDraftPrefs((p) => ({ ...p, profilePrivacyScope: opt.id }))}
                          className={`w-full p-3 rounded-[6px] border text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                            draftPrefs.profilePrivacyScope === opt.id
                              ? 'bg-[var(--bg-row-active)] border-[var(--accent)]'
                              : 'bg-[var(--bg-surface)] border-white/[0.06]'
                          }`}
                        >
                          <p className="text-sm font-semibold text-[var(--text-bright)]">{opt.label}</p>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">{opt.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06]">
                    <ToggleRow
                      label="Read Receipts"
                      description="Let friends see when you have read their direct messages."
                      checked={draftPrefs.readReceipts}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, readReceipts: v }))}
                    />
                    <ToggleRow
                      label="Typing Indicators"
                      description="Broadcast when you are typing in a DM or channel."
                      checked={draftPrefs.typingIndicators}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, typingIndicators: v }))}
                    />
                    <ToggleRow
                      label="Voice End-to-End Verification"
                      description="Enable persistent verification codes for WebRTC voice calls."
                      checked={draftPrefs.e2eeVerification}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, e2eeVerification: v }))}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'messaging' && (
                <div className="space-y-5">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Messaging Permissions</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-[var(--text-bright)] mb-1">
                        Sensitive Content Filters
                      </label>
                      <select
                        value={draftPrefs.contentFilter}
                        onChange={(e) => setDraftPrefs((p) => ({ ...p, contentFilter: e.target.value }))}
                        className="w-full px-3 py-2 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <option value="all">Blur media from everyone</option>
                        <option value="non_friends">Blur media from non-friends</option>
                        <option value="none">Do not blur</option>
                      </select>
                    </div>
                    <ToggleRow
                      label="Allow Direct Messages from Server Members"
                      description="Members of shared communities can message you directly."
                      checked={draftPrefs.allowServerDms}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, allowServerDms: v }))}
                    />
                    <div>
                      <label className="block text-sm font-medium text-[var(--text-bright)] mb-1">
                        Allow Friend Requests From
                      </label>
                      <select
                        value={draftPrefs.friendRequestScope}
                        onChange={(e) => setDraftPrefs((p) => ({ ...p, friendRequestScope: e.target.value }))}
                        className="w-full px-3 py-2 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <option value="everyone">Everyone</option>
                        <option value="fof">Friends of Friends</option>
                        <option value="server">Server Members Only</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'connections' && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold text-[var(--text-bright)]">Connections</h2>
                    <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                      These are accounts from other platforms. Connecting them here displays them on your Kord profile so friends can find you.
                    </p>
                  </div>

                  {/* Add a new connection grid (Discord-style) */}
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
                    <p className="text-xs font-bold text-[var(--text-bright)]">Add a new connection</p>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                      {CONNECTION_PLATFORMS.map((plat) => (
                        <button
                          key={plat.id}
                          type="button"
                          title={`Connect ${plat.name}`}
                          aria-label={`Connect ${plat.name}`}
                          onClick={() => {
                            setConnectingPlatform(plat)
                            setConnectHandle('')
                            setConnectUrl(plat.base)
                          }}
                          className={`h-11 rounded-[8px] bg-[var(--bg-surface)] hover:bg-[var(--bg-row-hover)] border flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                            connectingPlatform?.id === plat.id
                              ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                              : 'border-white/[0.08]'
                          }`}
                        >
                          <span
                            className="h-7 w-7 rounded-[6px] flex items-center justify-center shadow"
                            style={{ backgroundColor: plat.bg }}
                          >
                            {plat.svg}
                          </span>
                        </button>
                      ))}
                    </div>

                    {connectingPlatform && (
                      <div className="mt-3 p-3.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--accent)]/40 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-[var(--text-bright)]">
                            Connect {connectingPlatform.name}
                          </p>
                          <button
                            type="button"
                            onClick={() => setConnectingPlatform(null)}
                            aria-label="Cancel connection"
                            className="p-1 text-[var(--text-muted)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={connectHandle}
                            onChange={(e) => {
                              const val = e.target.value
                              setConnectHandle(val)
                              if (connectingPlatform.id !== 'domain') {
                                setConnectUrl(`${connectingPlatform.base}${val.trim()}`)
                              }
                            }}
                            placeholder={`Your ${connectingPlatform.name} username or tag`}
                            className="flex-1 px-3 py-1.5 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          />
                          <input
                            type="url"
                            value={connectUrl}
                            onChange={(e) => setConnectUrl(e.target.value)}
                            placeholder="https://..."
                            className="flex-1 px-3 py-1.5 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          />
                          <button
                            type="button"
                            disabled={!connectHandle.trim()}
                            onClick={() => {
                              const label = `${connectingPlatform.name}: ${connectHandle.trim()}`
                              const url = connectUrl.trim() || connectingPlatform.base
                              setDraftProfile((p) => ({
                                ...p,
                                custom_links: [...(p.custom_links || []), { label, url, platform: connectingPlatform.id }],
                              }))
                              setConnectingPlatform(null)
                              setConnectHandle('')
                              setConnectUrl('')
                            }}
                            className="px-3.5 py-1.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          >
                            Connect
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Linked OAuth Providers */}
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Linked Auth Providers
                    </p>
                    {identities.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">Email / Password account</p>
                    ) : (
                      identities.map((id) => (
                        <div key={id.id} className="flex items-center justify-between py-1.5 text-sm">
                          <span className="capitalize font-medium text-[var(--text-bright)]">{id.provider}</span>
                          <span className="text-xs text-[var(--success)] inline-flex items-center gap-1">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" /> Connected
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Connected Accounts List */}
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Connected Accounts ({(draftProfile.custom_links || []).length})
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftProfile((p) => ({
                            ...p,
                            custom_links: [...(p.custom_links || []), { label: 'Website', url: 'https://' }],
                          }))
                        }
                        className="px-2.5 py-1 rounded bg-[var(--bg-surface)] border border-white/10 text-[var(--text-normal)] hover:text-white text-xs font-medium inline-flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Custom Link
                      </button>
                    </div>
                    {(draftProfile.custom_links || []).length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] py-2">
                        No connections yet. Click any platform icon above to connect your account.
                      </p>
                    ) : (
                      (draftProfile.custom_links || []).map((link, idx) => (
                        <div key={idx} className="flex gap-2">
                          <input
                            type="text"
                            value={link.label}
                            onChange={(e) => {
                              const next = [...draftProfile.custom_links]
                              next[idx] = { ...next[idx], label: e.target.value }
                              setDraftProfile((p) => ({ ...p, custom_links: next }))
                            }}
                            placeholder="Label"
                            className="w-40 px-2.5 py-1.5 rounded bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          />
                          <input
                            type="url"
                            value={link.url}
                            onChange={(e) => {
                              const next = [...draftProfile.custom_links]
                              next[idx] = { ...next[idx], url: e.target.value }
                              setDraftProfile((p) => ({ ...p, custom_links: next }))
                            }}
                            placeholder="https://..."
                            className="flex-1 px-2.5 py-1.5 rounded bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          />
                          <button
                            type="button"
                            aria-label="Remove connection"
                            onClick={() =>
                              setDraftProfile((p) => ({
                                ...p,
                                custom_links: p.custom_links.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1.5 rounded text-[var(--danger)] hover:bg-[var(--danger)]/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'devices' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Devices &amp; Sessions</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-2 text-sm">
                    <p className="font-semibold text-[var(--text-bright)]">Current Session</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {typeof navigator !== 'undefined' ? navigator.userAgent : 'Web Client'}
                    </p>
                    <p className="text-xs text-[var(--success)]">Active now</p>
                  </div>
                </div>
              )}

              {activeTab === 'appearance' && (
                <div className="space-y-6">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Appearance</h2>

                  {/* Theme + Color Themes */}
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-5">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                        Default Themes
                      </p>
                      <div className="flex flex-wrap gap-3">
                        {[
                          { id: 'discord', label: 'Kord Dark', swatch: '#20222b' },
                          { id: 'obsidian', label: 'Midnight AMOLED', swatch: '#050507' },
                          { id: 'carbon', label: 'Slate', swatch: '#0c0c0f' },
                          { id: 'midnight', label: 'Deep Indigo', swatch: '#1e1b4b' },
                        ].map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setTheme(t.id)}
                            title={t.label}
                            aria-label={t.label}
                            className={`flex flex-col items-center gap-1.5 p-2 rounded-[8px] border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                              theme === t.id
                                ? 'bg-[var(--bg-row-active)] border-[var(--accent)]'
                                : 'bg-[var(--bg-surface)] border-white/[0.08] hover:border-white/20'
                            }`}
                          >
                            <span
                              className="h-10 w-10 rounded-full border-2 border-white/15 shadow-inner"
                              style={{ backgroundColor: t.swatch }}
                            />
                            <span className="text-[11px] font-medium text-[var(--text-bright)]">{t.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Color Themes
                        </p>
                        {draftPrefs.colorThemeAccent && (
                          <button
                            type="button"
                            onClick={() => setDraftPrefs((p) => ({ ...p, colorThemeAccent: '' }))}
                            className="text-[11px] text-[var(--text-link)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          >
                            Reset Accent
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {[
                          { name: 'Blurple', color: '#6366f1' },
                          { name: 'Crimson', color: '#e11d48' },
                          { name: 'Emerald', color: '#10b981' },
                          { name: 'Sky', color: '#0ea5e9' },
                          { name: 'Amber', color: '#f59e0b' },
                          { name: 'Violet', color: '#8b5cf6' },
                          { name: 'Rose', color: '#ec4899' },
                          { name: 'Teal', color: '#14b8a6' },
                        ].map((c) => {
                          const active = draftPrefs.colorThemeAccent === c.color
                          return (
                            <button
                              key={c.name}
                              type="button"
                              title={c.name}
                              aria-label={`${c.name} accent`}
                              onClick={() => setDraftPrefs((p) => ({ ...p, colorThemeAccent: c.color }))}
                              className={`h-9 w-9 rounded-full border-2 transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                                active ? 'border-white scale-110' : 'border-white/15'
                              }`}
                              style={{ backgroundColor: c.color }}
                            />
                          )
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Messages */}
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Messages</p>
                    <div className="grid grid-cols-2 gap-2">
                      {['cozy', 'compact'].map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setDraftPrefs((p) => ({ ...p, messageDisplay: mode }))}
                          className={`px-3 py-2 rounded-[4px] text-xs font-medium capitalize border focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                            draftPrefs.messageDisplay === mode
                              ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-normal)] border-white/[0.08]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-[var(--text-bright)]">Chat Font Scaling</span>
                        <span className="font-mono text-[var(--text-muted)]">{draftPrefs.fontSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={12}
                        max={20}
                        value={draftPrefs.fontSize}
                        onChange={(e) => setDraftPrefs((p) => ({ ...p, fontSize: Number(e.target.value) }))}
                        className="w-full accent-[var(--accent)]"
                      />
                    </div>

                    <ToggleRow
                      label="Show images, videos, and files"
                      checked={draftPrefs.inlineMedia}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, inlineMedia: v }))}
                    />
                    <ToggleRow
                      label="Show website and link previews"
                      checked={draftPrefs.linkPreviews}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, linkPreviews: v }))}
                    />
                    <ToggleRow
                      label="Show emoji reactions"
                      checked={draftPrefs.showEmojiReactions}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, showEmojiReactions: v }))}
                    />
                    <ToggleRow
                      label="Open threads in split view"
                      checked={draftPrefs.splitViewThreads}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, splitViewThreads: v }))}
                    />
                    <ToggleRow
                      label="Show user avatars"
                      checked={draftPrefs.showUserAvatars}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, showUserAvatars: v }))}
                    />
                    <div className="pt-1">
                      <label className="block text-sm font-medium text-[var(--text-bright)] mb-1">
                        Show spoiler content
                      </label>
                      <select
                        value={draftPrefs.spoilerMode}
                        onChange={(e) => setDraftPrefs((p) => ({ ...p, spoilerMode: e.target.value }))}
                        className="w-full px-3 py-2 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <option value="on_click">On click</option>
                        <option value="always">Always</option>
                        <option value="never">Only in DMs</option>
                      </select>
                    </div>
                  </div>

                  {/* Chat Box */}
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">Chat Box</p>
                    <ToggleRow
                      label="Preview emoji, mentions, and markdown syntax as you type"
                      checked={draftPrefs.emojiAutocomplete}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, emojiAutocomplete: v }))}
                    />
                    <ToggleRow
                      label="Automatically convert emoticons in your messages to emoji"
                      checked={draftPrefs.autoConvertEmoticons}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, autoConvertEmoticons: v }))}
                    />
                    <ToggleRow
                      label="Press Enter to send"
                      checked={draftPrefs.enterToSend}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, enterToSend: v }))}
                    />
                    <ToggleRow
                      label="Show send message button"
                      checked={draftPrefs.sendMessageButton}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, sendMessageButton: v }))}
                    />
                  </div>

                  {/* Search & Streamer Mode */}
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                        Search — By default, searching in DMs...
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { id: 'selected', label: 'Searches only in the selected DM' },
                          { id: 'all', label: 'Searches across all my DMs' },
                        ].map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setDraftPrefs((p) => ({ ...p, searchScope: s.id }))}
                            className={`px-3 py-2 rounded-[4px] text-xs font-medium border text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                              draftPrefs.searchScope === s.id
                                ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)] border-[var(--accent)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-normal)] border-white/[0.08]'
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/[0.06]">
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                        Streamer Mode
                      </p>
                      <ToggleRow
                        label="Enable Streamer Mode"
                        description="Hides personal info (email, connected accounts), invite links, and disables notifications."
                        checked={draftPrefs.streamerMode}
                        onChange={(v) => setDraftPrefs((p) => ({ ...p, streamerMode: v }))}
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'accessibility' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Accessibility</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-2">
                    <ToggleRow
                      label="Enable Reduced Motion"
                      description="Minimizes animations and transitions across Kord."
                      checked={draftPrefs.reducedMotion}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, reducedMotion: v }))}
                    />
                    <ToggleRow
                      label="High-Contrast Focus Rings"
                      description="Displays bold keyboard focus outlines on all interactive controls."
                      checked={draftPrefs.highContrastFocus}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, highContrastFocus: v }))}
                    />
                    <ToggleRow
                      label="Always Underline Links"
                      description="Adds visible underlines to clickable links in messages."
                      checked={draftPrefs.underlineLinks}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, underlineLinks: v }))}
                    />
                    <div className="pt-3">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-[var(--text-bright)]">Color Saturation</span>
                        <span className="font-mono text-[var(--text-muted)]">{draftPrefs.saturation}%</span>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={100}
                        value={draftPrefs.saturation}
                        onChange={(e) => setDraftPrefs((p) => ({ ...p, saturation: Number(e.target.value) }))}
                        className="w-full accent-[var(--accent)]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'voice' && (
                <div className="space-y-5">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Voice &amp; Video</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { key: 'inputDeviceId', label: 'Microphone', kind: 'audioinput' },
                        { key: 'outputDeviceId', label: 'Speakers', kind: 'audiooutput' },
                        { key: 'cameraDeviceId', label: 'Camera', kind: 'videoinput' },
                      ].map((dev) => (
                        <div key={dev.key}>
                          <label className="block text-[11px] font-bold uppercase text-[var(--text-muted)] mb-1">
                            {dev.label}
                          </label>
                          <select
                            value={draftPrefs[dev.key]}
                            onChange={(e) => setDraftPrefs((p) => ({ ...p, [dev.key]: e.target.value }))}
                            className="w-full px-2.5 py-2 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          >
                            <option value="default">System Default</option>
                            {mediaDevices
                              .filter((d) => d.kind === dev.kind)
                              .map((d, i) => (
                                <option key={d.deviceId || i} value={d.deviceId}>
                                  {d.label || `${dev.label} ${i + 1}`}
                                </option>
                              ))}
                          </select>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-bright)] inline-flex items-center gap-1.5">
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Mic Test
                        </span>
                        <button
                          type="button"
                          onClick={handleToggleMicTest}
                          className="px-3 py-1.5 rounded-[4px] bg-[var(--accent)] text-white text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          {micTesting ? 'Stop Test' : "Let's Check"}
                        </button>
                      </div>
                      <div className="h-2.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--success)] transition-all duration-75"
                          style={{ width: `${micLevel}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-bright)] inline-flex items-center gap-1.5">
                          <Video className="h-3.5 w-3.5" aria-hidden="true" /> Camera Preview
                        </span>
                        <button
                          type="button"
                          onClick={handleToggleCamPreview}
                          className="px-3 py-1.5 rounded-[4px] bg-[var(--bg-surface)] border border-white/10 text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          {camPreviewOn ? 'Stop Preview' : 'Test Video'}
                        </button>
                      </div>
                      {camPreviewOn && (
                        <video ref={camVideoRef} autoPlay muted playsInline className="w-full max-w-xs rounded-[6px] border border-white/10" />
                      )}
                    </div>

                    <ToggleRow
                      label="Echo Cancellation"
                      checked={draftPrefs.echoCancellation}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, echoCancellation: v }))}
                    />
                    <ToggleRow
                      label="Noise Suppression"
                      checked={draftPrefs.noiseSuppression}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, noiseSuppression: v }))}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'chat' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Text &amp; Chat</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06]">
                    <ToggleRow
                      label="Show Link Previews"
                      checked={draftPrefs.linkPreviews}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, linkPreviews: v }))}
                    />
                    <ToggleRow
                      label="Inline Images &amp; Videos"
                      checked={draftPrefs.inlineMedia}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, inlineMedia: v }))}
                    />
                    <ToggleRow
                      label="Large Emojis"
                      checked={draftPrefs.largeEmojis}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, largeEmojis: v }))}
                    />
                    <ToggleRow
                      label="Press Enter to Send"
                      checked={draftPrefs.enterToSend}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, enterToSend: v }))}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'notifications' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Notifications</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06]">
                    <ToggleRow
                      label="Desktop Browser Notifications"
                      description="Show OS alerts when messages arrive in the background."
                      checked={draftPrefs.desktopNotifications}
                      onChange={async (v) => {
                        if (v && typeof Notification !== 'undefined' && Notification.permission === 'default') {
                          await Notification.requestPermission()
                        }
                        setDraftPrefs((p) => ({ ...p, desktopNotifications: v }))
                      }}
                    />
                    <ToggleRow
                      label="Sound Effects"
                      description="Play notification sound when new messages arrive."
                      checked={draftPrefs.soundEffects}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, soundEffects: v }))}
                    />
                    <div className="py-3 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-[var(--text-bright)]">Notification Sound</p>
                        <p className="text-xs text-[var(--text-muted)]">Choose the chime played for incoming messages.</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={draftPrefs.notificationSound || 'discord'}
                          onChange={(e) => setDraftPrefs((p) => ({ ...p, notificationSound: e.target.value }))}
                          aria-label="Notification sound"
                          className="px-3 py-1.5 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          {NOTIFICATION_SOUNDS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => previewNotificationSound(draftPrefs.notificationSound || 'discord')}
                          className="px-3 py-1.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Preview</span>
                        </button>
                      </div>
                    </div>
                    <ToggleRow
                      label="Mute Direct Message Alerts"
                      checked={draftPrefs.muteDms}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, muteDms: v }))}
                    />
                    <ToggleRow
                      label="Mentions Only"
                      checked={draftPrefs.mentionsOnly}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, mentionsOnly: v }))}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'keybinds' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Keybinds</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
                    {[
                      { key: 'quickSwitcher', label: 'Quick Switcher / Search' },
                      { key: 'settings', label: 'Open User Settings' },
                      { key: 'toggleMute', label: 'Toggle Microphone Mute' },
                      { key: 'toggleDeafen', label: 'Toggle Audio Deafen' },
                    ].map((kb) => (
                      <div key={kb.key} className="flex items-center justify-between gap-4">
                        <span className="text-sm text-[var(--text-bright)]">{kb.label}</span>
                        <input
                          type="text"
                          value={draftPrefs.keybinds?.[kb.key] || ''}
                          onChange={(e) =>
                            setDraftPrefs((p) => ({
                              ...p,
                              keybinds: { ...p.keybinds, [kb.key]: e.target.value },
                            }))
                          }
                          className="w-36 px-2.5 py-1 rounded bg-[var(--bg-surface)] border border-white/10 text-xs font-mono text-center text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'language' && (
                <div className="space-y-5">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Language &amp; Time</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                        Select a Language
                      </label>
                      <select
                        value={draftPrefs.language}
                        onChange={(e) => setDraftPrefs((p) => ({ ...p, language: e.target.value }))}
                        className="w-full max-w-sm px-3 py-2 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <option value="en-US">English (US)</option>
                        <option value="en-GB">English (UK)</option>
                        <option value="es-ES">Español</option>
                        <option value="fr-FR">Français</option>
                        <option value="de-DE">Deutsch</option>
                        <option value="ja-JP">日本語</option>
                      </select>
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                        Time Format
                      </p>
                      <div className="flex gap-2">
                        {[
                          { id: 'auto', label: 'Auto' },
                          { id: '12h', label: '12-hour' },
                          { id: '24h', label: '24-hour' },
                        ].map((tf) => (
                          <button
                            key={tf.id}
                            type="button"
                            onClick={() => setDraftPrefs((p) => ({ ...p, timeFormat: tf.id }))}
                            className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold border focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                              draftPrefs.timeFormat === tf.id
                                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-normal)] border-white/[0.08]'
                            }`}
                          >
                            {tf.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'system' && (
                <div className="space-y-5">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">System &amp; Keybinds</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06]">
                    <ToggleRow
                      label="Minimize Kord to System Tray"
                      description="Keep Kord running in the tray when closing the desktop window."
                      checked={draftPrefs.minimizeToTray}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, minimizeToTray: v }))}
                    />
                    <ToggleRow
                      label="Enable Hardware Acceleration"
                      description="Uses your GPU to make Kord animations smoother."
                      checked={draftPrefs.hardwareAcceleration}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, hardwareAcceleration: v }))}
                    />
                    <ToggleRow
                      label="Enable Streamer Mode"
                      description="Automatically masks emails, invite codes, and desktop notifications."
                      checked={draftPrefs.streamerMode}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, streamerMode: v }))}
                    />
                  </div>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Keybinds
                    </p>
                    {[
                      { key: 'quickSwitcher', label: 'Quick Switcher / Search' },
                      { key: 'settings', label: 'Open User Settings' },
                      { key: 'toggleMute', label: 'Toggle Microphone Mute' },
                      { key: 'toggleDeafen', label: 'Toggle Audio Deafen' },
                    ].map((kb) => (
                      <div key={kb.key} className="flex items-center justify-between gap-4">
                        <span className="text-sm text-[var(--text-bright)]">{kb.label}</span>
                        <input
                          type="text"
                          value={draftPrefs.keybinds?.[kb.key] || ''}
                          onChange={(e) =>
                            setDraftPrefs((p) => ({
                              ...p,
                              keybinds: { ...p.keybinds, [kb.key]: e.target.value },
                            }))
                          }
                          className="w-36 px-2.5 py-1 rounded bg-[var(--bg-surface)] border border-white/10 text-xs font-mono text-center text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'games' && (
                <div className="space-y-5">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Registered Games</h2>

                  {/* Current Game Card */}
                  <div
                    className={`p-4 rounded-[8px] border flex items-center justify-between gap-4 ${
                      draftPrefs.currentActivity
                        ? 'bg-[var(--success)]/15 border-[var(--success)]/40'
                        : 'bg-[var(--bg-base)] border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-10 w-10 rounded-[8px] flex items-center justify-center shrink-0 ${
                          draftPrefs.currentActivity
                            ? 'bg-[var(--success)] text-white'
                            : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                        }`}
                      >
                        <Gamepad2 className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text-bright)] truncate">
                          {draftPrefs.currentActivity
                            ? `Playing ${draftPrefs.currentActivity}`
                            : 'No game active'}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {draftPrefs.currentActivity
                            ? 'Visible to your friends & server members when Share Activity is on'
                            : 'Auto-detected on Kord Desktop, or pick a game below on Web'}
                        </p>
                      </div>
                    </div>
                    {draftPrefs.currentActivity && (
                      <button
                        type="button"
                        onClick={() => setDraftPrefs((p) => ({ ...p, currentActivity: '' }))}
                        className="px-3 py-1.5 rounded-[4px] bg-[var(--bg-base)] border border-white/10 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {/* Add / Set Custom Game */}
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Connect a Game or App
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customGameInput}
                        onChange={(e) => setCustomGameInput(e.target.value)}
                        placeholder="Enter game name (e.g. Valorant, Minecraft, GTA V)"
                        className="flex-1 px-3 py-2 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      />
                      <button
                        type="button"
                        disabled={!customGameInput.trim()}
                        onClick={() => {
                          const g = customGameInput.trim()
                          if (!g) return
                          setDraftPrefs((p) => ({
                            ...p,
                            currentActivity: g,
                            registeredGames: Array.from(new Set([...(p.registeredGames || []), g])),
                          }))
                          setCustomGameInput('')
                        }}
                        className="px-4 py-2 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        Set Playing
                      </button>
                    </div>

                    <div className="pt-1">
                      <p className="text-[11px] font-semibold text-[var(--text-muted)] mb-2">
                        Quick Pick Popular Games
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          'Minecraft',
                          'Valorant',
                          'Counter-Strike 2',
                          'Grand Theft Auto V',
                          'Roblox',
                          'League of Legends',
                          'Fortnite',
                          'Apex Legends',
                          'Elden Ring',
                          'Spotify',
                        ].map((g) => {
                          const active = draftPrefs.currentActivity === g
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() =>
                                setDraftPrefs((p) => ({
                                  ...p,
                                  currentActivity: active ? '' : g,
                                }))
                              }
                              className={`px-2.5 py-1 rounded-[4px] text-xs font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                                active
                                  ? 'bg-[var(--success)] text-white border-[var(--success)]'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-normal)] border-white/[0.08] hover:text-white'
                              }`}
                            >
                              {g}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'activity' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Activity Privacy</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06]">
                    <ToggleRow
                      label="Share my activity"
                      description="Shows your online status and active huddles to friends."
                      checked={draftPrefs.shareActivity}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, shareActivity: v }))}
                    />
                    <ToggleRow
                      label="Share when I update my custom status"
                      checked={draftPrefs.shareStatusActivity}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, shareStatusActivity: v }))}
                    />
                    <ToggleRow
                      label="Allow friends to join my voice huddles"
                      checked={draftPrefs.allowActivityJoining}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, allowActivityJoining: v }))}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'advanced' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-[var(--text-bright)]">Developer</h2>
                  <div className="p-4 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06]">
                    <ToggleRow
                      label="Developer Mode"
                      description="Enables Copy User ID / Channel ID / Message ID in context menus and profile viewers."
                      checked={draftPrefs.developerMode}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, developerMode: v }))}
                    />
                    <ToggleRow
                      label="Application Test Mode"
                      description="Enables local development and diagnostics overlays for Kord."
                      checked={draftPrefs.applicationTestMode}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, applicationTestMode: v }))}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'inventory' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-[var(--text-bright)]">Quests &amp; Inventory</h2>
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.()
                        onOpenQuestsPage?.()
                      }}
                      className="px-3 py-1.5 rounded-[4px] bg-[var(--accent)] text-white text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      Browse Quests
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {COSMETIC_DECORATIONS.filter((f) => unlockedSet.has(f.id)).map((f) => {
                      const equipped = draftProfile.avatar_decoration === f.id
                      return (
                        <div key={f.id} className="p-3 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[var(--text-bright)]">{f.name}</p>
                            <p className="text-[11px] text-[var(--text-muted)]">Avatar Decoration</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftProfile((p) => ({ ...p, avatar_decoration: equipped ? '' : f.id }))
                            }
                            className={`px-3 py-1.5 rounded text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                              equipped ? 'bg-[var(--bg-surface)] text-[var(--text-normal)]' : 'bg-[var(--accent)] text-white'
                            }`}
                          >
                            {equipped ? 'Unequip' : 'Equip'}
                          </button>
                        </div>
                      )
                    })}
                    {PROFILE_EFFECTS.filter((ef) => unlockedSet.has(ef.id)).map((ef) => {
                      const equipped = draftProfile.profile_effect === ef.id
                      return (
                        <div key={ef.id} className="p-3 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[var(--text-bright)]">{ef.name}</p>
                            <p className="text-[11px] text-[var(--text-muted)]">Profile Effect</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftProfile((p) => ({ ...p, profile_effect: equipped ? '' : ef.id }))
                            }
                            className={`px-3 py-1.5 rounded text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                              equipped ? 'bg-[var(--bg-surface)] text-[var(--text-normal)]' : 'bg-[var(--accent)] text-white'
                            }`}
                          >
                            {equipped ? 'Unequip' : 'Equip'}
                          </button>
                        </div>
                      )
                    })}
                    {COSMETIC_NAMEPLATES.filter((np) => unlockedSet.has(np.id)).map((np) => {
                      const equipped = draftProfile.nameplate_style === np.id
                      return (
                        <div key={np.id} className="p-3 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between gap-3">
                          <div>
                            <p className={`text-sm font-semibold ${np.cssClass}`}>{np.name}</p>
                            <p className="text-[11px] text-[var(--text-muted)]">Nameplate</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftProfile((p) => ({ ...p, nameplate_style: equipped ? '' : np.id }))
                            }
                            className={`px-3 py-1.5 rounded text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                              equipped ? 'bg-[var(--bg-surface)] text-[var(--text-normal)]' : 'bg-[var(--accent)] text-white'
                            }`}
                          >
                            {equipped ? 'Unequip' : 'Equip'}
                          </button>
                        </div>
                      )
                    })}
                    {COSMETIC_BADGES.filter((b) => unlockedSet.has(b.id)).map((b) => {
                      const equipped = (draftProfile.equipped_badges || []).includes(b.id)
                      return (
                        <div key={b.id} className="p-3 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[var(--text-bright)]">{b.name}</p>
                            <p className="text-[11px] text-[var(--text-muted)]">Profile Badge</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftProfile((p) => {
                                const cur = Array.isArray(p.equipped_badges) ? p.equipped_badges : []
                                return {
                                  ...p,
                                  equipped_badges: equipped
                                    ? cur.filter((id) => id !== b.id)
                                    : [...cur.slice(-4), b.id],
                                }
                              })
                            }
                            className={`px-3 py-1.5 rounded text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                              equipped ? 'bg-[var(--bg-surface)] text-[var(--text-normal)]' : 'bg-[var(--accent)] text-white'
                            }`}
                          >
                            {equipped ? 'Unequip' : 'Equip'}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Unsaved Changes Bar */}
            <AnimatePresence>
              {isDirty && (
                <m.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 20 }}
                  className="fixed bottom-4 left-4 right-4 md:left-[264px] md:right-8 z-30 max-w-[740px] mx-auto px-4 py-2.5 rounded-[6px] bg-[var(--bg-base)] border border-white/15 shadow-2xl flex items-center justify-between gap-3"
                >
                  <span className="text-xs font-medium text-[var(--text-bright)]">
                    Careful — you have unsaved changes!
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="px-3 py-1.5 rounded text-xs font-medium text-[var(--text-normal)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveAll}
                      className="px-4 py-1.5 rounded-[4px] bg-[var(--success)] text-white text-xs font-semibold disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
          </div>

          {/* Logout confirmation modal */}
          {confirmLogout && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="logout-confirm-title"
              className="fixed inset-0 z-[120] bg-black/75 flex items-center justify-center p-4"
            >
              <div className="w-full max-w-sm rounded-[8px] bg-[var(--bg-elevated)] border border-white/10 p-5 space-y-4">
                <h3 id="logout-confirm-title" className="text-base font-bold text-[var(--text-bright)]">
                  Log Out
                </h3>
                <p className="text-sm text-[var(--text-muted)]">Are you sure you want to log out of Kord?</p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmLogout(false)}
                    className="px-3 py-1.5 rounded text-xs font-medium text-[var(--text-normal)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-4 py-1.5 rounded-[4px] bg-[var(--danger)] hover:bg-[var(--danger-hover)] text-white text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    Log Out
                  </button>
                </div>
              </div>
            </div>
          )}
        </m.div>
      )}
    </AnimatePresence>
  )
}
