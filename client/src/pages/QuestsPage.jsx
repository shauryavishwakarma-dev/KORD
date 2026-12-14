import { useEffect, useMemo, useState } from 'react'
import { m } from 'framer-motion'
import {
  Sparkles,
  Check,
  Coins,
  Flame,
  Clock,
  MessageSquare,
  Headphones,
  Smile,
  BarChart3,
  MessageCircle,
  UserPlus,
  ShoppingBag,
  ArrowRight,
  Gift,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const ICON_MAP = {
  MessageSquare,
  Headphones,
  Smile,
  BarChart3,
  MessageCircle,
  Sparkles,
  UserPlus,
}

function getTimeUntilUtcMidnight() {
  const now = new Date()
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  const diff = Math.max(0, Math.floor((next - now.getTime()) / 1000))
  const h = String(Math.floor(diff / 3600)).padStart(2, '0')
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0')
  const s = String(diff % 60).padStart(2, '0')
  return { diff, label: `${h}:${m}:${s}` }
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
      toast.success(`+${data?.orb_reward ?? quest.orb_reward} Orbs claimed!`)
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
      toast.success(`Daily Master Bonus: +${data?.orb_reward ?? 200} Orbs!`)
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
        <div className="rounded-[10px] bg-[var(--bg-surface)] border border-white/[0.08] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] text-[11px] font-semibold">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Daily Quests</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--bg-base)] border border-white/10 text-[var(--text-normal)] text-[11px] font-mono tabular-nums">
                <Clock className="h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Resets in {countdown.label}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--warning)]/15 text-[var(--warning)] text-[11px] font-semibold">
                <Flame className="h-3 w-3" aria-hidden="true" />
                <span>{profile?.quest_streak ?? 0}d Streak</span>
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[var(--text-bright)]">Earn Orbs Every Day</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Accept today&apos;s quests, complete them naturally in Kord, and spend Orbs in the Cosmetics Shop.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--bg-base)] border border-[var(--warning)]/35 text-[var(--warning)] text-sm font-semibold tabular-nums">
              <Coins className="h-4 w-4" aria-hidden="true" />
              <span>{profile?.orbs_balance ?? 0} Orbs</span>
            </div>
            <button
              type="button"
              onClick={onOpenShop}
              className="px-4 py-2 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>Open Shop</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Daily Master Bonus Banner */}
        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--warning)]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <Gift className="h-4 w-4 text-[var(--warning)]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[var(--text-bright)]">
                Daily Master Bonus — +200 Bonus Orbs
              </h2>
            </div>
            <div className="grid grid-cols-3 gap-2 max-w-md">
              {[1, 2, 3].map((step) => (
                <div
                  key={step}
                  className={`h-2 rounded-full transition-colors ${
                    claimedTodayCount >= step ? 'bg-[var(--warning)]' : 'bg-[var(--bg-base)]'
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {Math.min(3, claimedTodayCount)} / 3 Daily Quests Claimed Today
            </p>
          </div>

          <button
            type="button"
            disabled={dailyBonusClaimed || claimedTodayCount < 3 || busyId === 'daily-bonus'}
            onClick={handleClaimBonus}
            className={`px-4 py-2 rounded-md text-xs font-semibold shrink-0 transition-colors duration-150 active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
              dailyBonusClaimed
                ? 'bg-[var(--bg-base)] text-[var(--success)] border border-[var(--success)]/30'
                : claimedTodayCount >= 3
                  ? 'bg-[var(--warning)] text-black hover:opacity-90'
                  : 'bg-[var(--bg-base)] text-[var(--text-muted)] border border-white/[0.06] cursor-not-allowed'
            }`}
          >
            {dailyBonusClaimed
              ? 'Bonus Claimed'
              : busyId === 'daily-bonus'
                ? 'Claiming...'
                : 'Claim +200 Orbs'}
          </button>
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
              className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                tab === t.id
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-bright)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Quest Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredQuests.map((q, idx) => {
            const uq = uqById[q.id]
            const progress = Math.min(q.target_count, uq?.progress || 0)
            const pct = Math.round((progress / q.target_count) * 100)
            const isClaimed = uq?.status === 'claimed'
            const isReady = uq && progress >= q.target_count && !isClaimed
            const Icon = ICON_MAP[q.icon] || Sparkles

            return (
              <m.div
                key={q.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.14, delay: Math.min(idx * 0.03, 0.18) }}
                className="rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] hover:border-white/20 transition-colors duration-150 overflow-hidden flex flex-col justify-between"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: q.accent_token || 'var(--accent)' }} />
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="h-10 w-10 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-center shrink-0"
                        style={{ color: q.accent_token || 'var(--accent)' }}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[var(--text-bright)]">{q.title}</h3>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">{q.description}</p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--warning)]/15 text-[var(--warning)] text-[11px] font-semibold tabular-nums shrink-0">
                      <Coins className="h-3 w-3" aria-hidden="true" />
                      +{q.orb_reward}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--text-muted)]">Progress</span>
                      <span className="font-mono text-[var(--text-bright)] tabular-nums">
                        {progress} / {q.target_count}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-base)] overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: q.accent_token || 'var(--accent)',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    {!uq ? (
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => handleAccept(q)}
                        className="w-full py-2 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        {busyId === q.id ? 'Accepting...' : 'Accept Quest'}
                      </button>
                    ) : isReady ? (
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => handleClaim(q)}
                        className="w-full py-2 rounded-[4px] bg-[var(--success)] hover:opacity-90 text-white text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        {busyId === q.id ? 'Claiming...' : `Claim +${q.orb_reward} Orbs`}
                      </button>
                    ) : isClaimed ? (
                      <div className="w-full py-2 rounded-md bg-[var(--bg-base)] border border-[var(--success)]/30 text-[var(--success)] text-xs font-semibold flex items-center justify-center gap-1.5">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Claimed</span>
                      </div>
                    ) : (
                      <div className="w-full py-2 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.06] text-center text-xs font-medium text-[var(--text-muted)]">
                        In Progress ({progress} / {q.target_count})
                      </div>
                    )}
                  </div>
                </div>
              </m.div>
            )
          })}
        </div>
      </div>
    </main>
  )
}
