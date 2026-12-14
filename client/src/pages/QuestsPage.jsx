import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { currency } from '../config/brand'
import OrbIcon from '../components/icons/OrbIcon'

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

  const activeCount = useMemo(
    () => userDailyQuests.filter((uq) => uq.status !== 'claimed').length,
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
      toast.success(`+${data?.orb_reward ?? quest.orb_reward} ${currency.name} claimed`)
    } catch (err) {
      toast.error(err?.message || `Could not claim ${currency.name}`)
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
      toast.success(`Daily Milestone: +${data?.orb_reward ?? 200} ${currency.name}`)
    } catch (err) {
      toast.error(err?.message || 'Could not claim bonus')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <main id="main-content" className="flex-1 h-full bg-[var(--bg-canvas)] overflow-y-auto px-6 py-7">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Compact Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-zinc-100">
              Daily Quests
            </h1>
            <span className="font-mono text-xs tabular-nums text-zinc-400">
              Resets in {countdown.label}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs font-medium tabular-nums text-zinc-100">
              <OrbIcon className="w-3.5 h-3.5" />
              <span>{(profile?.orbs_balance ?? 0).toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onOpenShop}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded px-1.5 py-1"
            >
              <span>Open Shop</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Single-Row Daily Milestone Bar */}
        <div className="rounded-lg border border-white/[0.08] bg-[var(--bg-surface)] px-5 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 flex-1 min-w-[220px]">
            <span className="text-xs font-medium text-zinc-200 whitespace-nowrap">
              Daily Milestone
            </span>
            <div className="flex items-center gap-2 flex-1 max-w-xs">
              {[1, 2, 3].map((step) => {
                const filled = claimedTodayCount >= step
                return (
                  <div key={step} className="flex-1 flex items-center gap-1.5">
                    <div
                      className={`h-1.5 flex-1 rounded-full transition-colors ${
                        filled ? 'bg-[var(--accent)]' : 'bg-white/[0.08]'
                      }`}
                    />
                    <span className="font-mono text-[10px] tabular-nums text-zinc-500">
                      {step}/3
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1 text-xs font-mono font-medium tabular-nums text-zinc-200">
              <OrbIcon className="w-3.5 h-3.5" />
              <span>+200 {currency.name}</span>
            </span>
            {dailyBonusClaimed ? (
              <span className="w-24 h-8 inline-flex items-center justify-center gap-1 text-xs font-medium text-[var(--success)]">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Claimed</span>
              </span>
            ) : (
              <button
                type="button"
                disabled={claimedTodayCount < 3 || busyId === 'daily-bonus'}
                onClick={handleClaimBonus}
                className={`w-24 h-8 rounded-md text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  claimedTodayCount >= 3
                    ? 'bg-[var(--accent)] hover:opacity-90 text-white'
                    : 'bg-white/[0.04] text-zinc-500 border border-white/[0.06] cursor-not-allowed'
                }`}
              >
                {busyId === 'daily-bonus' ? 'Claiming...' : 'Claim'}
              </button>
            )}
          </div>
        </div>

        {/* Underline Filter Tab Bar */}
        <div className="flex items-center gap-6 border-b border-white/[0.08]">
          {[
            { id: 'all', label: `All (${dailyQuests.length})` },
            { id: 'active', label: `Active (${activeCount})` },
            { id: 'claimed', label: `Claimed (${claimedTodayCount})` },
          ].map((t) => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`pb-2.5 text-xs font-medium tabular-nums border-b-2 -mb-px transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  active
                    ? 'border-[var(--accent)] text-zinc-100'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            )
          })}
        </div>

        {/* High-Density Mission List */}
        <div className="rounded-lg border border-white/[0.08] bg-[var(--bg-surface)] divide-y divide-white/[0.06]">
          {filteredQuests.map((q, idx) => {
            const uq = uqById[q.id]
            const progress = Math.min(q.target_count, uq?.progress || 0)
            const pct = Math.round((progress / q.target_count) * 100)
            const isClaimed = uq?.status === 'claimed'
            const isReady = Boolean(uq && progress >= q.target_count && !isClaimed)
            const isActive = Boolean(uq && !isReady && !isClaimed)
            const indexLabel = String(idx + 1).padStart(2, '0')

            return (
              <div
                key={q.id}
                className="px-5 py-4 flex items-center justify-between gap-6 hover:bg-white/[0.02] transition-colors"
              >
                {/* Left: Index + Status Dot + Title & Description */}
                <div className="flex-1 min-w-0 flex items-center gap-3.5">
                  <span className="font-mono text-xs tabular-nums text-zinc-500 w-6 shrink-0">
                    {indexLabel}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      isReady || isClaimed
                        ? 'bg-[var(--success)]'
                        : isActive
                          ? 'bg-[var(--accent)]'
                          : 'bg-zinc-600'
                    }`}
                  />
                  <div className="min-w-0">
                    <h2 className="text-sm font-medium text-zinc-100 truncate">
                      {q.title}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5 truncate">
                      {q.description}
                    </p>
                  </div>
                </div>

                {/* Middle: Progress Label + Razor-Thin Track */}
                <div className="w-44 hidden sm:flex flex-col gap-1.5 shrink-0">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-400">
                    <span>
                      {progress} / {q.target_count}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isReady || isClaimed ? 'bg-[var(--success)]' : 'bg-[var(--accent)]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Right: Clean Reward Value + Fixed-Width Action */}
                <div className="flex items-center gap-4 shrink-0">
                  <span className="inline-flex items-center gap-1.5 min-w-[54px] justify-end">
                    <OrbIcon className="w-3.5 h-3.5" />
                    <span className="font-mono text-xs font-medium tabular-nums text-zinc-200">
                      +{q.orb_reward}
                    </span>
                  </span>

                  {!uq ? (
                    <button
                      type="button"
                      disabled={busyId === q.id}
                      onClick={() => handleAccept(q)}
                      className="w-24 h-8 rounded-md bg-white/[0.07] hover:bg-white/[0.13] text-zinc-100 border border-white/[0.08] text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      {busyId === q.id ? '...' : 'Accept'}
                    </button>
                  ) : isReady ? (
                    <button
                      type="button"
                      disabled={busyId === q.id}
                      onClick={() => handleClaim(q)}
                      className="w-24 h-8 rounded-md bg-[var(--accent)] hover:opacity-90 text-white text-xs font-medium transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      {busyId === q.id ? '...' : 'Claim'}
                    </button>
                  ) : isClaimed ? (
                    <span className="w-24 h-8 inline-flex items-center justify-center gap-1 text-xs font-medium text-[var(--success)]">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Claimed</span>
                    </span>
                  ) : (
                    <span className="w-24 h-8 rounded-md inline-flex items-center justify-center text-xs font-medium text-zinc-400 border border-white/[0.06] cursor-default">
                      Active
                    </span>
                  )}
                </div>
              </div>
            )
          })}

          {filteredQuests.length === 0 && (
            <div className="px-5 py-10 text-center text-xs text-zinc-400">
              No quests in this view.
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
