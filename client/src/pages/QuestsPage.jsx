import { useEffect, useMemo, useState } from 'react'
import { m } from 'framer-motion'
import { Check, Flame, Clock, ShoppingBag, ArrowRight, Gift } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { brand, currency } from '../config/brand'
import OrbIcon from '../components/icons/OrbIcon'
import QuestBannerArtwork from '../components/quests/QuestBannerArtwork'

function getTimeUntilUtcMidnight() {
  const now = new Date()
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  const diff = Math.max(0, Math.floor((next - now.getTime()) / 1000))
  const h = String(Math.floor(diff / 3600)).padStart(2, '0')
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0')
  const s = String(diff % 60).padStart(2, '0')
  return { diff, label: `${h}:${m}:${s}` }
}

function QuestProgressAndAction({ quest, uq, busyId, onAccept, onClaim }) {
  const progress = Math.min(quest.target_count, uq?.progress || 0)
  const pct = Math.round((progress / quest.target_count) * 100)
  const isClaimed = uq?.status === 'claimed'
  const isReady = Boolean(uq && progress >= quest.target_count && !isClaimed)

  if (!uq) {
    return (
      <div className="pt-1">
        <button
          type="button"
          disabled={busyId === quest.id}
          onClick={() => onAccept(quest)}
          className="w-full py-2 px-3 rounded-md bg-white/[0.08] hover:bg-white/[0.14] active:opacity-90 border border-white/[0.08] text-zinc-100 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          {busyId === quest.id ? 'Accepting...' : 'Accept Quest'}
        </button>
      </div>
    )
  }

  if (isReady) {
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-[11px] tabular-nums">
          <span className="text-[var(--text-bright)] font-medium">Completed</span>
          <span className="font-mono text-[var(--text-bright)]">
            {progress} / {quest.target_count}
          </span>
        </div>
        <button
          type="button"
          disabled={busyId === quest.id}
          onClick={() => onClaim(quest)}
          className="w-full py-2 px-3 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <OrbIcon className="w-3.5 h-3.5" />
          <span>{busyId === quest.id ? 'Claiming...' : `Claim +${quest.orb_reward} Orbs`}</span>
        </button>
      </div>
    )
  }

  if (isClaimed) {
    return (
      <div className="flex items-center justify-between pt-1">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-base)] border border-white/[0.08] text-[var(--success)] text-[11px] font-medium">
          <Check className="h-3 w-3" aria-hidden="true" />
          <span>Claimed</span>
        </span>
        <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
          {progress} / {quest.target_count}
        </span>
      </div>
    )
  }

  // In Progress: subtle muted bar with inline percentage + crisp tabular-nums counter
  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-between text-[11px] tabular-nums">
        <span className="text-[var(--text-muted)] font-medium">In progress · {pct}%</span>
        <span className="font-mono text-[var(--text-bright)]">
          {progress} / {quest.target_count}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-[var(--bg-base)] overflow-hidden">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export default function QuestsPage({
  dailyQuests = [],
  userDailyQuests = [],
  dailyBonusClaimed = false,
  onRefreshQuests,
  onOpenShop,
}) {
  const { user, profile, refreshProfile } = useAuth()
  const { toast } = useToast()
  const [tab, setTab] = useState('all') // 'all' | 'active' | 'claimed'
  const [busyId, setBusyId] = useState(null)
  const [countdown, setCountdown] = useState(() => getTimeUntilUtcMidnight())

  useEffect(() => {
    const timer = setInterval(() => {
      const next = getTimeUntilUtcMidnight()
      setCountdown(next)
      if (next.diff === 0) {
        onRefreshQuests?.()
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [onRefreshQuests])

  const uqById = useMemo(() => {
    const map = {}
    for (const uq of userDailyQuests) map[uq.quest_id] = uq
    return map
  }, [userDailyQuests])

  const claimedTodayCount = useMemo(
    () => userDailyQuests.filter((uq) => uq.status === 'claimed').length,
    [userDailyQuests]
  )

  const filteredQuests = useMemo(() => {
    return dailyQuests.filter((q) => {
      const uq = uqById[q.id]
      if (tab === 'active') return uq && uq.status !== 'claimed'
      if (tab === 'claimed') return uq?.status === 'claimed'
      return true
    })
  }, [dailyQuests, uqById, tab])

  // Featured Quest: highest orb_reward (preferring ready/active if tied) when showing the full set
  const { featuredQuest, gridQuests } = useMemo(() => {
    if (filteredQuests.length === 0) return { featuredQuest: null, gridQuests: [] }
    if (tab !== 'all' || filteredQuests.length < 4) {
      return { featuredQuest: null, gridQuests: filteredQuests }
    }
    const sorted = [...filteredQuests].sort((a, b) => {
      const uqa = uqById[a.id]
      const uqb = uqById[b.id]
      const aReady = uqa && (uqa.progress || 0) >= a.target_count && uqa.status !== 'claimed' ? 1 : 0
      const bReady = uqb && (uqb.progress || 0) >= b.target_count && uqb.status !== 'claimed' ? 1 : 0
      if (aReady !== bReady) return bReady - aReady
      return (b.orb_reward || 0) - (a.orb_reward || 0)
    })
    const featured = sorted[0]
    const rest = filteredQuests.filter((q) => q.id !== featured.id)
    return { featuredQuest: featured, gridQuests: rest }
  }, [filteredQuests, tab, uqById])

  const handleAccept = async (quest) => {
    if (!user?.id || busyId) return
    setBusyId(quest.id)
    try {
      const todayUtc = new Date().toISOString().slice(0, 10)
      const { error } = await supabase.from('user_daily_quests').upsert(
        {
          user_id: user.id,
          quest_id: quest.id,
          quest_date: todayUtc,
          status: 'accepted',
          progress: 0,
        },
        { onConflict: 'user_id,quest_id,quest_date' }
      )
      if (error) throw error
      await onRefreshQuests?.()
      toast.success(`Accepted: ${quest.title}`)
    } catch (err) {
      toast.error(err?.message || 'Could not accept quest')
    } finally {
      setBusyId(null)
    }
  }

  const handleClaim = async (quest) => {
    if (!user?.id || busyId) return
    setBusyId(quest.id)
    try {
      const { data, error } = await supabase.rpc('claim_daily_quest_orbs', {
        p_quest_id: quest.id,
      })
      if (error) throw error
      await Promise.all([onRefreshQuests?.(), refreshProfile()])
      toast.success(`+${data?.orb_reward ?? quest.orb_reward} Orbs claimed`)
    } catch (err) {
      toast.error(err?.message || 'Could not claim Orbs')
    } finally {
      setBusyId(null)
    }
  }

  const handleClaimBonus = async () => {
    if (!user?.id || busyId || dailyBonusClaimed || claimedTodayCount < 3) return
    setBusyId('daily-bonus')
    try {
      const { data, error } = await supabase.rpc('claim_daily_bonus_orbs')
      if (error) throw error
      await Promise.all([onRefreshQuests?.(), refreshProfile()])
      toast.success(`Daily Master Bonus: +${data?.orb_reward ?? 200} Orbs`)
    } catch (err) {
      toast.error(err?.message || 'Could not claim bonus')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <main id="main-content" className="flex-1 h-full bg-[var(--bg-canvas)] overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--bg-base)] border border-white/[0.08] text-[var(--text-bright)] text-[11px] font-semibold">
                <OrbIcon className="w-3.5 h-3.5" />
                <span>Quests</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--bg-base)] border border-white/[0.08] text-[var(--text-normal)] text-[11px] font-mono tabular-nums">
                <Clock className="h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Resets in {countdown.label}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--bg-base)] border border-white/[0.08] text-[var(--text-normal)] text-[11px] font-semibold tabular-nums">
                <Flame className="h-3 w-3 text-[var(--warning)]" aria-hidden="true" />
                <span>{profile?.quest_streak ?? 0}d Streak</span>
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
              Daily Quests
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Accept quests, complete them across {brand.name}, and spend {currency.name} in the Cosmetics Shop.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-[var(--text-bright)] text-sm font-semibold tabular-nums">
              <OrbIcon className="w-4 h-4" />
              <span>{profile?.orbs_balance ?? 0} Orbs</span>
            </div>
            <button
              type="button"
              onClick={onOpenShop}
              className="px-4 py-2 rounded-md bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.08] active:opacity-90 text-[var(--text-bright)] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>Open Shop</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Daily Master Bonus Banner */}
        <div className="rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <Gift className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--text-bright)]">
                Daily Master Bonus: +200 Orbs
              </h2>
            </div>
            <div className="grid grid-cols-3 gap-2 max-w-md">
              {[1, 2, 3].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-full transition-colors ${
                    claimedTodayCount >= step ? 'bg-[var(--accent)]' : 'bg-[var(--bg-base)]'
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {Math.min(3, claimedTodayCount)} / 3 daily quests claimed today
            </p>
          </div>

          {dailyBonusClaimed ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-base)] border border-white/[0.08] text-[var(--success)] text-xs font-medium shrink-0">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bonus Claimed</span>
            </span>
          ) : (
            <button
              type="button"
              disabled={claimedTodayCount < 3 || busyId === 'daily-bonus'}
              onClick={handleClaimBonus}
              className={`px-4 py-2 rounded-md text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors duration-150 active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                claimedTodayCount >= 3
                  ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                  : 'bg-[var(--bg-base)] text-[var(--text-muted)] border border-white/[0.06] cursor-not-allowed'
              }`}
            >
              <OrbIcon className="w-3.5 h-3.5" />
              <span>{busyId === 'daily-bonus' ? 'Claiming...' : 'Claim +200 Orbs'}</span>
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3">
          {[
            { id: 'all', label: `Today's Quests (${dailyQuests.length})` },
            {
              id: 'active',
              label: `In Progress (${userDailyQuests.filter((uq) => uq.status !== 'claimed').length})`,
            },
            {
              id: 'claimed',
              label: `Claimed (${claimedTodayCount})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold tabular-nums transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                tab === t.id
                  ? 'bg-white/[0.12] text-[var(--text-bright)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-bright)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Featured Quest + Balanced 3x2 / 2x3 Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {featuredQuest && (
            <m.div
              key={featuredQuest.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
              className="col-span-full rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] hover:border-white/20 transition-colors duration-150 overflow-hidden grid grid-cols-1 md:grid-cols-[45%_55%]"
            >
              <div className="relative h-40 md:h-auto md:min-h-[176px]">
                <QuestBannerArtwork questId={featuredQuest.id} />
                <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-[#0d0e12]/90 border border-white/10 text-[10px] font-semibold uppercase tracking-wider text-zinc-200">
                  Featured
                </span>
                <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0d0e12]/90 border border-white/10 text-zinc-100 text-[11px] font-semibold tabular-nums">
                  <OrbIcon className="w-3.5 h-3.5" />
                  <span>+{featuredQuest.orb_reward}</span>
                </span>
              </div>

              <div className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
                    {featuredQuest.title}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                    {featuredQuest.description}
                  </p>
                </div>

                <QuestProgressAndAction
                  quest={featuredQuest}
                  uq={uqById[featuredQuest.id]}
                  busyId={busyId}
                  onAccept={handleAccept}
                  onClaim={handleClaim}
                />
              </div>
            </m.div>
          )}

          {gridQuests.map((q, idx) => (
            <m.div
              key={q.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14, delay: Math.min(idx * 0.025, 0.15) }}
              className="rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] hover:border-white/20 transition-colors duration-150 overflow-hidden flex flex-col justify-between"
            >
              {/* Full-bleed bespoke SVG quest banner */}
              <div className="relative h-28 w-full">
                <QuestBannerArtwork questId={q.id} />
                <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0d0e12]/90 border border-white/10 text-zinc-100 text-[11px] font-semibold tabular-nums">
                  <OrbIcon className="w-3.5 h-3.5" />
                  <span>+{q.orb_reward}</span>
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold tracking-[-0.01em] text-[var(--text-bright)]">
                    {q.title}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2">
                    {q.description}
                  </p>
                </div>

                <QuestProgressAndAction
                  quest={q}
                  uq={uqById[q.id]}
                  busyId={busyId}
                  onAccept={handleAccept}
                  onClaim={handleClaim}
                />
              </div>
            </m.div>
          ))}

          {filteredQuests.length === 0 && (
            <div className="col-span-full rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] p-10 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--text-bright)]">No quests in this view</p>
              <p className="text-xs text-[var(--text-muted)]">
                Switch to Today&apos;s Quests to accept new daily challenges.
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
