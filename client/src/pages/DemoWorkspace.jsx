import { Suspense, useEffect, useState } from 'react'
import { Hash, Volume2, Award, ShoppingBag, ShieldAlert, Settings, Send, MessageSquare, Users } from 'lucide-react'
import { brand, currency, features } from '../config/brand'
import { ALL_SHOP_CATALOG, SHOP_BUNDLES } from '../lib/cosmetics'
import { lazyWithRetry } from '../lib/lazyWithRetry'
import DecoratedAvatar from '../components/DecoratedAvatar'
import OrbIcon from '../components/icons/OrbIcon'

const QuestsPage = lazyWithRetry(() => import('./QuestsPage'))
const ShopPage = lazyWithRetry(() => import('./ShopPage'))
const AdminDashboard = lazyWithRetry(() => import('./AdminDashboard'))
const SettingsOverlay = lazyWithRetry(() => import('../components/settings/SettingsOverlay'))
const UserProfileModal = lazyWithRetry(() => import('../components/UserProfileModal'))

const DEMO_PROFILE = {
  id: 'demo-user',
  username: 'alex_dev',
  pronouns: 'they/them',
  bio: 'Systems & frontend - shipping v2.4 release.',
  banner_color: '#1e293b',
  orbs_balance: 850,
  quest_streak: 4,
  plan_tier: 'pro',
  is_admin: true,
  avatar_decoration: 'dec-pulse-ring',
  equipped_badges: ['badge-orb-hunter'],
  unlocked_cosmetics: ['dec-pulse-ring', 'fx-aurora-glow', 'badge-orb-hunter'],
}

const DEMO_QUESTS = [
  { id: 'daily-chatter', title: 'Active Chatter', description: 'Send 10 messages in any channel or DM', target_count: 10, orb_reward: 100 },
  { id: 'daily-huddle', title: 'Voice Huddle', description: 'Join a voice or video huddle', target_count: 1, orb_reward: 150 },
  { id: 'daily-reactor', title: 'Quick Reactor', description: 'React with emojis to 5 messages', target_count: 5, orb_reward: 75 },
  { id: 'daily-pollster', title: 'Decision Maker', description: 'Vote in or create a poll', target_count: 1, orb_reward: 100 },
  { id: 'daily-thread', title: 'Thread Explorer', description: 'Reply in 2 threaded conversations', target_count: 2, orb_reward: 100 },
  { id: 'daily-story', title: 'Storyteller', description: 'Post a story or view 3 stories', target_count: 3, orb_reward: 75 },
  { id: 'daily-social', title: 'Social Spark', description: 'Send a DM or accept a friend request', target_count: 1, orb_reward: 100 },
]

const DEMO_USER_QUESTS = [
  { quest_id: 'daily-chatter', status: 'accepted', progress: 7 },
  { quest_id: 'daily-huddle', status: 'completed', progress: 1 },
  { quest_id: 'daily-reactor', status: 'claimed', progress: 5 },
]

const INITIAL_MESSAGES = [
  { id: 'm1', sender: 'aria', role: 'Maintainer', text: 'Deploy finished: TURN relay checks passed across all regions.', time: '10:42 AM' },
  { id: 'm2', sender: 'mika', role: 'Design', text: 'Updated the quest banner SVGs and tightened spacing on the shop cards.', time: '10:44 AM' },
  { id: 'm3', sender: 'alex_dev', role: 'Pro', text: 'Looks crisp. Testing the live huddle audio and thread replies now.', time: '10:46 AM' },
]

export default function DemoWorkspace({ onExitDemo }) {
  const [section, setSection] = useState('chat') // 'chat' | 'quests' | 'shop' | 'admin'
  const [activeChannel, setActiveChannel] = useState('releases')
  const [messages, setMessages] = useState(INITIAL_MESSAGES)
  const [draft, setDraft] = useState('')
  const [pollVotes, setPollVotes] = useState({ a: 6, b: 3 })
  const [myVote, setMyVote] = useState('a')
  const [threadOpen, setThreadOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [demoProfile, setDemoProfile] = useState(DEMO_PROFILE)

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault()
        setSettingsOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleSend = (e) => {
    e.preventDefault()
    if (!draft.trim()) return
    setMessages((prev) => [
      ...prev,
      {
        id: `demo-${Date.now()}`,
        sender: demoProfile.username,
        role: 'Pro',
        text: draft.trim(),
        time: 'Just now',
      },
    ])
    setDraft('')
  }

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[var(--bg-base)] text-[var(--text-normal)] overflow-hidden">
      {/* Subtle Preview Mode Banner */}
      <div className="h-9 px-4 bg-[var(--bg-dock)] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2 w-2 rounded-full bg-[var(--success)] shrink-0" />
          <span className="font-medium text-[var(--text-bright)] truncate">
            Preview Mode - Sign up to save changes
          </span>
        </div>
        <button
          type="button"
          onClick={onExitDemo}
          className="px-3 py-1 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold shrink-0 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          Sign up
        </button>
      </div>

      {/* Workspace Shell */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Server Rail */}
        <nav aria-label="Demo servers" className="w-[64px] bg-[var(--bg-base)] border-r border-white/[0.06] py-3 flex flex-col items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSection('chat')}
            aria-label={brand.name}
            className="h-11 w-11 rounded-xl bg-[var(--accent)] text-white font-bold text-sm flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            {brand.name.slice(0, 1).toUpperCase()}
          </button>
          <div className="w-7 h-px bg-white/[0.08]" />
          <button
            type="button"
            onClick={() => setSection('chat')}
            className="h-11 w-11 rounded-full bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-bright)] flex items-center justify-center hover:rounded-xl transition-all"
          >
            EN
          </button>
        </nav>

        {/* Channel & Navigation Sidebar */}
        <aside className="w-60 bg-[var(--bg-dock)] border-r border-white/[0.06] flex flex-col justify-between shrink-0">
          <div className="p-3 space-y-4 overflow-y-auto">
            <div className="space-y-1">
              <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Workspace
              </p>
              {features.enableQuests && (
                <button
                  type="button"
                  onClick={() => setSection('quests')}
                  className={`w-full px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2 transition-colors ${
                    section === 'quests' ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)]' : 'text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)]'
                  }`}
                >
                  <Award className="h-4 w-4" aria-hidden="true" />
                  <span>Quests</span>
                </button>
              )}
              {features.enableShop && (
                <button
                  type="button"
                  onClick={() => setSection('shop')}
                  className={`w-full px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center justify-between transition-colors ${
                    section === 'shop' ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)]' : 'text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>Shop</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums text-[var(--text-bright)]">
                    <OrbIcon className="w-3.5 h-3.5" />
                    {demoProfile.orbs_balance}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSection('admin')}
                className={`w-full px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2 transition-colors ${
                  section === 'admin' ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)]' : 'text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)]'
                }`}
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <span>Admin Console</span>
              </button>
            </div>

            <div className="space-y-1">
              <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Text Channels
              </p>
              {['releases', 'design-qa', 'general'].map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    setActiveChannel(ch)
                    setSection('chat')
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2 transition-colors ${
                    section === 'chat' && activeChannel === ch
                      ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)]'
                      : 'text-[var(--text-normal)] hover:bg-[var(--bg-row-hover)]'
                  }`}
                >
                  <Hash className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  <span>{ch}</span>
                </button>
              ))}
            </div>

            {features.enableVoiceHuddles && (
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Voice Huddle
                </p>
                <div className="px-2.5 py-2 rounded-md bg-[var(--success)]/10 border border-[var(--success)]/25 text-xs flex items-center justify-between text-[var(--success)]">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Voice Lounge</span>
                  </span>
                  <span className="tabular-nums font-mono text-[11px]">3 live</span>
                </div>
              </div>
            )}
          </div>

          {/* Bottom User Dock */}
          <div className="p-2.5 bg-[var(--bg-base)] border-t border-white/[0.06] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-2 min-w-0 flex-1 text-left p-1 rounded-md hover:bg-white/[0.05] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <DecoratedAvatar
                username={demoProfile.username}
                decorationId={demoProfile.avatar_decoration}
                sizeClass="h-8 w-8"
                textClass="text-[11px]"
                presence="online"
                ringBgClass="ring-[var(--bg-base)]"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-bright)] truncate">
                  {demoProfile.username}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">Pro Preview</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <Suspense fallback={<div className="flex-1 bg-[var(--bg-canvas)]" />}>
          {section === 'quests' && (
            <QuestsPage
              dailyQuests={DEMO_QUESTS}
              userDailyQuests={DEMO_USER_QUESTS}
              dailyBonusClaimed={false}
              onOpenShop={() => setSection('shop')}
            />
          )}

          {section === 'shop' && (
            <ShopPage
              shopItems={ALL_SHOP_CATALOG.map((i) => ({ ...i, orb_price: i.price, css_class: i.cssClass }))}
              shopBundles={SHOP_BUNDLES}
              unlockedCosmetics={demoProfile.unlocked_cosmetics.map((id) => ({ cosmetic_id: id }))}
              onGoToQuests={() => setSection('quests')}
            />
          )}

          {section === 'admin' && <AdminDashboard isDemo />}

          {section === 'chat' && (
            <main id="main-content" className="flex-1 min-w-0 flex flex-col bg-[var(--bg-canvas)]">
              <header className="h-12 px-4 border-b border-white/[0.06] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Hash className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  <h1 className="text-sm font-semibold text-[var(--text-bright)]">{activeChannel}</h1>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setThreadOpen((o) => !o)}
                    className="px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-normal)] hover:text-white inline-flex items-center gap-1.5"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Thread (2)</span>
                  </button>
                  <span className="px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-muted)] inline-flex items-center gap-1 tabular-nums">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>14</span>
                  </span>
                </div>
              </header>

              <div className="flex-1 min-h-0 flex overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {messages.map((m) => (
                    <div key={m.id} className="flex items-start gap-3">
                      <DecoratedAvatar username={m.sender} sizeClass="h-9 w-9" textClass="text-xs" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-semibold text-[var(--text-bright)]">{m.sender}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-muted)]">
                            {m.role}
                          </span>
                          <span className="text-[11px] tabular-nums text-[var(--text-muted)]">{m.time}</span>
                        </div>
                        <p className="text-sm text-[var(--text-normal)] mt-0.5">{m.text}</p>
                      </div>
                    </div>
                  ))}

                  {/* Interactive Poll */}
                  {features.enablePolls && (
                    <div className="max-w-md p-4 rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] space-y-3">
                      <p className="text-xs font-semibold text-[var(--text-bright)]">
                        Next release priority?
                      </p>
                      {[
                        { id: 'a', label: 'Mobile push notifications' },
                        { id: 'b', label: 'Screen share 60fps mode' },
                      ].map((opt) => {
                        const total = pollVotes.a + pollVotes.b
                        const pct = Math.round((pollVotes[opt.id] / total) * 100)
                        const selected = myVote === opt.id
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (myVote === opt.id) return
                              setPollVotes((v) => ({
                                ...v,
                                [myVote]: Math.max(0, v[myVote] - 1),
                                [opt.id]: v[opt.id] + 1,
                              }))
                              setMyVote(opt.id)
                            }}
                            className={`w-full p-2 rounded-md border text-left text-xs flex items-center justify-between transition-colors ${
                              selected
                                ? 'bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--text-bright)]'
                                : 'bg-[var(--bg-base)] border-white/[0.06] text-[var(--text-normal)]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            <span className="font-mono tabular-nums">{pct}%</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                {threadOpen && (
                  <aside className="w-72 border-l border-white/[0.06] bg-[var(--bg-sidebar)] p-4 space-y-3 shrink-0">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold text-[var(--text-bright)]">Thread</h2>
                      <button type="button" onClick={() => setThreadOpen(false)} className="text-xs text-[var(--text-muted)] hover:text-white">
                        Close
                      </button>
                    </div>
                    <div className="p-2.5 rounded-md bg-[var(--bg-base)] border border-white/[0.06] text-xs space-y-1">
                      <p className="font-semibold text-[var(--text-bright)]">aria</p>
                      <p className="text-[var(--text-normal)]">Latency looks solid under 40ms.</p>
                    </div>
                    <div className="p-2.5 rounded-md bg-[var(--bg-base)] border border-white/[0.06] text-xs space-y-1">
                      <p className="font-semibold text-[var(--text-bright)]">mika</p>
                      <p className="text-[var(--text-normal)]">Confirmed on Linux desktop too.</p>
                    </div>
                  </aside>
                )}
              </div>

              <form onSubmit={handleSend} className="p-3 border-t border-white/[0.06] flex items-center gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message #${activeChannel} (demo sandbox)`}
                  className="flex-1 px-3 py-2 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                />
                <button
                  type="submit"
                  aria-label="Send demo message"
                  className="px-3.5 py-2 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send</span>
                </button>
              </form>
            </main>
          )}
        </Suspense>
      </div>

      <Suspense fallback={null}>
        <SettingsOverlay
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          userId={demoProfile.id}
          profile={demoProfile}
          onUpdateProfile={async (patch) => setDemoProfile((p) => ({ ...p, ...patch }))}
          onSignOut={onExitDemo}
          unlockedCosmetics={demoProfile.unlocked_cosmetics.map((id) => ({ cosmetic_id: id }))}
          onOpenQuestsPage={() => setSection('quests')}
          isDemo
        />
        <UserProfileModal
          isOpen={profileOpen}
          onClose={() => setProfileOpen(false)}
          member={demoProfile}
          presence="online"
          currentUserId={demoProfile.id}
          onEditProfile={() => {
            setProfileOpen(false)
            setSettingsOpen(true)
          }}
        />
      </Suspense>
    </div>
  )
}
