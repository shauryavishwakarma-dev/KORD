import { Suspense, useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import {
  User,
  Palette,
  Shield,
  Link2,
  Laptop,
  Accessibility,
  Mic,
  Bell,
  Globe,
  Code2,
  Award,
  UserCheck,
  CreditCard,
  LogOut,
  Search,
  X,
  Menu,
  Gamepad2,
  Eye,
  Cpu,
  MessageCircle,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'
import { SettingsTabSkeleton } from './SettingsControls'
import { lazyWithRetry } from '../../lib/lazyWithRetry'
import { brand, features } from '../../config/brand'

const AccountSettingsTab = lazyWithRetry(() => import('./AccountSettingsTab'))
const ProfileCosmeticsTab = lazyWithRetry(() => import('./ProfileCosmeticsTab'))
const VoiceVideoSettingsTab = lazyWithRetry(() => import('./VoiceVideoSettingsTab'))
const AppearanceA11yTab = lazyWithRetry(() => import('./AppearanceA11yTab'))
const KeybindsPrivacyTab = lazyWithRetry(() => import('./KeybindsPrivacyTab'))
const BillingSettingsTab = lazyWithRetry(() => import('./BillingSettingsTab'))

const SECTIONS = [
  {
    group: 'USER SETTINGS',
    items: [
      { id: 'account', label: 'Account', icon: User },
      { id: 'profiles', label: 'Profiles', icon: UserCheck },
      ...(features.enableBilling ? [{ id: 'billing', label: 'Billing & Pro', icon: CreditCard }] : []),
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
      { id: 'inventory', label: 'Quests & Inventory', icon: Award },
      { id: 'advanced', label: 'Developer', icon: Code2 },
    ],
  },
]

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

const buildProfileSnapshot = (p) => ({
  username: p?.username || '',
  pronouns: p?.pronouns || '',
  bio: p?.bio || '',
  avatar: p?.avatar || '',
  banner_color: p?.banner_color || '#18181b',
  banner_url: p?.banner_url || '',
  equipped_banner: p?.equipped_banner || '',
  status_emoji: p?.status_emoji || '',
  status_text: p?.status_text || '',
  avatar_decoration: p?.avatar_decoration || p?.equipped_frame || '',
  profile_effect: p?.profile_effect || '',
  profile_frame: p?.profile_frame || '',
  nameplate_style: p?.nameplate_style || '',
  equipped_badges: Array.isArray(p?.equipped_badges) ? p.equipped_badges : [],
  custom_links: Array.isArray(p?.custom_links) ? p.custom_links : [],
})

export default function SettingsOverlay({
  isOpen,
  onClose,
  userId,
  profile,
  onUpdateProfile,
  onSignOut,
  unlockedCosmetics = [],
  onOpenQuestsPage,
  isDemo = false,
}) {
  const titleId = useId()
  const overlayRef = useRef(null)
  const prevFocusRef = useRef(null)
  const { preferences, savePreferences } = usePreferences()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState('account')
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draftProfile, setDraftProfile] = useState(() => buildProfileSnapshot(profile))
  const [draftPrefs, setDraftPrefs] = useState(preferences)
  const [identities, setIdentities] = useState([])

  useEffect(() => {
    if (!isOpen) return
    setDraftProfile(buildProfileSnapshot(profile))
    setDraftPrefs(preferences)
    setConfirmLogout(false)
  }, [isOpen, profile, preferences])

  useEffect(() => {
    if (!isOpen) return
    supabase.auth.getUser().then(({ data }) => {
      setIdentities(data?.user?.identities || [])
    })
  }, [isOpen])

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
        equipped_banner: draftProfile.equipped_banner || null,
        status_emoji: draftProfile.status_emoji || null,
        status_text: draftProfile.status_text || null,
        avatar_decoration: draftProfile.avatar_decoration || null,
        equipped_frame: draftProfile.avatar_decoration || null,
        profile_effect: draftProfile.profile_effect || null,
        profile_frame: draftProfile.profile_frame || null,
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
              className="p-2 rounded-md bg-[var(--bg-elevated)] text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <h1 id={titleId} className="text-sm font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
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
                  placeholder="Search settings"
                  aria-label="Search settings"
                  className="w-full pl-8 pr-3 py-1.5 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] placeholder-[var(--text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                />
              </div>

              <nav aria-label="Settings categories" className="space-y-4">
                {filteredSections.map((sec) => (
                  <div key={sec.group} className="space-y-0.5">
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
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
                          className={`w-full px-2.5 py-1.5 rounded-md text-[13px] flex items-center gap-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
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
                className="w-full px-2.5 py-1.5 rounded-md text-[13px] font-medium text-[var(--danger)] hover:bg-[var(--danger)]/15 flex items-center justify-between transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <span>Log Out</span>
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="px-2.5 text-[10px] font-mono text-[var(--text-muted)]">{brand.name} v1.0.5</p>
            </div>
          </aside>

          {/* Right Content Pane */}
          <div className="flex-1 min-w-0 overflow-y-auto relative bg-[var(--bg-surface)]">
            <div className="hidden md:flex flex-col items-center gap-1 fixed top-6 right-8 z-20">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings (Escape)"
                className="h-9 w-9 rounded-full border border-white/20 text-[var(--text-muted)] hover:text-[var(--text-bright)] hover:border-white/40 flex items-center justify-center transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-[10px] font-mono font-semibold tracking-wider text-[var(--text-muted)]">ESC</span>
            </div>

            <div className="max-w-[740px] mx-auto px-5 md:px-10 py-8 pb-28 space-y-6">
              <Suspense fallback={<SettingsTabSkeleton />}>
                {(activeTab === 'account' || activeTab === 'devices') && (
                  <AccountSettingsTab
                    activeTab={activeTab}
                    profile={profile}
                    draftProfile={draftProfile}
                    streamerMode={draftPrefs.streamerMode}
                    onEditProfiles={() => setActiveTab('profiles')}
                    onCloseOverlay={onClose}
                  />
                )}

                {(activeTab === 'profiles' || activeTab === 'inventory') && (
                  <ProfileCosmeticsTab
                    activeTab={activeTab}
                    userId={userId}
                    profile={profile}
                    draftProfile={draftProfile}
                    setDraftProfile={setDraftProfile}
                    unlockedSet={unlockedSet}
                    onCloseOverlay={onClose}
                    onOpenQuestsPage={onOpenQuestsPage}
                  />
                )}

                {activeTab === 'voice' && (
                  <VoiceVideoSettingsTab draftPrefs={draftPrefs} setDraftPrefs={setDraftPrefs} />
                )}

                {(activeTab === 'appearance' || activeTab === 'accessibility') && (
                  <AppearanceA11yTab
                    activeTab={activeTab}
                    draftPrefs={draftPrefs}
                    setDraftPrefs={setDraftPrefs}
                  />
                )}

                {activeTab === 'billing' && features.enableBilling && (
                  <BillingSettingsTab profile={profile} isDemo={isDemo} />
                )}

                {['privacy', 'messaging', 'notifications', 'system', 'language', 'games', 'activity', 'connections', 'advanced'].includes(activeTab) && (
                  <KeybindsPrivacyTab
                    activeTab={activeTab}
                    draftPrefs={draftPrefs}
                    setDraftPrefs={setDraftPrefs}
                    draftProfile={draftProfile}
                    setDraftProfile={setDraftProfile}
                    identities={identities}
                  />
                )}
              </Suspense>
            </div>

            <AnimatePresence>
              {isDirty && (
                <m.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  transition={{ duration: 0.14 }}
                  className="fixed bottom-4 left-4 right-4 md:left-[264px] md:right-8 z-30 max-w-[740px] mx-auto px-4 py-2.5 rounded-lg bg-[var(--bg-base)] border border-white/15 shadow-lg flex items-center justify-between gap-3"
                >
                  <span className="text-xs font-medium text-[var(--text-bright)]">
                    You have unsaved changes
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--text-normal)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveAll}
                      className="px-4 py-1.5 rounded-md bg-[var(--success)] text-white text-xs font-semibold disabled:opacity-50 active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      {saving ? 'Saving...' : 'Save changes'}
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
              <div className="w-full max-w-sm rounded-xl bg-[var(--bg-elevated)] border border-white/10 p-5 space-y-4">
                <h3 id="logout-confirm-title" className="text-base font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
                  Log out
                </h3>
                <p className="text-sm text-[var(--text-muted)]">Are you sure you want to log out of {brand.name}?</p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmLogout(false)}
                    className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--text-normal)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-4 py-1.5 rounded-md bg-[var(--danger)] hover:bg-[var(--danger-hover)] text-white text-xs font-semibold active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    Log out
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
