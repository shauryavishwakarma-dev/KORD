import { useMemo, useState } from 'react'
import { Sparkles, Check, Compass, BarChart3, ShoppingBag, ArrowRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { getFrameMeta, getProfileEffectMeta } from '../lib/cosmetics'

export default function QuestsPage({
  quests = [],
  userQuests = [],
  onRefreshQuests,
  onOpenShop,
}) {
  const { user, profile, updateProfile } = useAuth()
  const { toast } = useToast()
  const [tab, setTab] = useState('all') // 'all' | 'active' | 'claimed'
  const [busyId, setBusyId] = useState(null)

  const uqById = useMemo(() => {
    const map = {}
    for (const uq of userQuests) map[uq.quest_id] = uq
    return map
  }, [userQuests])

  const filteredQuests = useMemo(() => {
    return quests.filter((q) => {
      const uq = uqById[q.id]
      if (tab === 'active') return uq && uq.status !== 'claimed'
      if (tab === 'claimed') return uq?.status === 'claimed'
      return true
    })
  }, [quests, uqById, tab])

  const handleAccept = async (quest) => {
    if (!user?.id || busyId) return
    setBusyId(quest.id)
    try {
      const { error } = await supabase.from('user_quests').upsert(
        {
          user_id: user.id,
          quest_id: quest.id,
          status: 'accepted',
          progress: 0,
        },
        { onConflict: 'user_id,quest_id' }
      )
      if (error) throw error
      await onRefreshQuests?.()
      toast.success(`Accepted quest: ${quest.title}`)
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
      const { data, error } = await supabase.rpc('claim_quest_cosmetic_reward', {
        p_quest_id: quest.id,
      })
      if (error) throw error
      await onRefreshQuests?.()
      toast.success(`Unlocked ${data?.reward_label || quest.reward_label}!`)
    } catch (err) {
      toast.error(err?.message || 'Could not claim reward')
    } finally {
      setBusyId(null)
    }
  }

  const handleEquip = async (quest) => {
    if (!profile?.id || busyId) return
    setBusyId(quest.id)
    try {
      if (quest.reward_type === 'avatar_decoration') {
        await updateProfile({ avatar_decoration: quest.reward_id, equipped_frame: quest.reward_id })
        toast.success(`Equipped ${quest.reward_label}!`)
      } else if (quest.reward_type === 'profile_effect') {
        await updateProfile({ profile_effect: quest.reward_id })
        toast.success(`Equipped ${quest.reward_label}!`)
      } else {
        toast.success(`${quest.reward_label} badge is active on your profile!`)
      }
    } catch (err) {
      toast.error(err?.message || 'Could not equip reward')
    } finally {
      setBusyId(null)
    }
  }

  const featured = quests[0]

  return (
    <main id="main-content" className="flex-1 h-full bg-[var(--bg-canvas)] overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Hero Banner */}
        <div className="rounded-[10px] bg-[var(--bg-surface)] border border-white/[0.08] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] text-[11px] font-semibold">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kord Quests</span>
            </div>
            <h1 className="text-2xl font-bold text-[var(--text-bright)]">
              {featured ? featured.title : 'Complete Quests, Unlock Profile Cosmetics'}
            </h1>
            <p className="text-sm text-[var(--text-muted)] max-w-xl">
              Accept quests and use Kord naturally—join huddles, vote in polls, reply in threads—to unlock permanent Avatar Decorations, Badges, and Profile Effects.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenShop}
            className="px-4 py-2.5 rounded-[6px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Rewards Inventory</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3">
          {[
            { id: 'all', label: `All Quests (${quests.length})` },
            {
              id: 'active',
              label: `Active (${userQuests.filter((uq) => uq.status !== 'claimed').length})`,
            },
            {
              id: 'claimed',
              label: `Claimed (${userQuests.filter((uq) => uq.status === 'claimed').length})`,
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

        {/* Quest Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredQuests.map((q) => {
            const uq = uqById[q.id]
            const progress = Math.min(q.target_count, uq?.progress || 0)
            const pct = Math.round((progress / q.target_count) * 100)
            const isClaimed = uq?.status === 'claimed'
            const isCompleted = uq && progress >= q.target_count && !isClaimed
            const isEquipped =
              (q.reward_type === 'avatar_decoration' &&
                (profile?.avatar_decoration === q.reward_id || profile?.equipped_frame === q.reward_id)) ||
              (q.reward_type === 'profile_effect' && profile?.profile_effect === q.reward_id)

            const previewFrame = q.reward_type === 'avatar_decoration' ? getFrameMeta(q.reward_id) : null
            const previewEffect = q.reward_type === 'profile_effect' ? getProfileEffectMeta(q.reward_id) : null

            return (
              <div
                key={q.id}
                className="rounded-[8px] bg-[var(--bg-surface)] border border-white/[0.08] overflow-hidden flex flex-col justify-between"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: q.accent_color || 'var(--accent)' }} />
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        {q.category} · {q.reward_type.replace('_', ' ')}
                      </span>
                      <h2 className="text-base font-bold text-[var(--text-bright)]">{q.title}</h2>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">{q.description}</p>
                    </div>

                    {/* Live Reward Preview on User Avatar */}
                    <div
                      className="relative h-14 w-14 rounded-[8px] bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-center shrink-0 overflow-hidden"
                      title={`Reward: ${q.reward_label}`}
                    >
                      {previewEffect && (
                        <div className="absolute inset-0 pointer-events-none" style={previewEffect.overlayStyle} />
                      )}
                      {q.reward_type === 'badge' ? (
                        q.reward_id === 'pioneer' ? (
                          <Compass className="h-6 w-6 text-[var(--accent)]" aria-hidden="true" />
                        ) : (
                          <BarChart3 className="h-6 w-6 text-[var(--warning)]" aria-hidden="true" />
                        )
                      ) : (
                        <div
                          className="h-9 w-9 rounded-full bg-[var(--bg-elevated)] text-[11px] font-bold text-[var(--text-bright)] flex items-center justify-center overflow-hidden"
                          style={previewFrame?.ringStyle}
                        >
                          {profile?.avatar ? (
                            <img src={profile.avatar} alt="" className="h-full w-full object-cover" />
                          ) : (
                            profile?.username?.slice(0, 2).toUpperCase() || 'K'
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[var(--text-normal)]">
                        Reward: <strong className="text-[var(--text-bright)]">{q.reward_label}</strong>
                      </span>
                      <span className="font-mono text-[var(--text-muted)]">
                        {progress} / {q.target_count}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-base)] overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: q.accent_color || 'var(--accent)',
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
                    ) : isCompleted ? (
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => handleClaim(q)}
                        className="w-full py-2 rounded-[4px] bg-[var(--success)] hover:opacity-90 text-white text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        {busyId === q.id ? 'Claiming...' : `Claim ${q.reward_label}`}
                      </button>
                    ) : isClaimed ? (
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => handleEquip(q)}
                        className="w-full py-2 rounded-[4px] bg-[var(--bg-base)] border border-[var(--success)]/40 text-[var(--success)] hover:bg-[var(--success)]/10 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEquipped ? 'Equipped' : `Equip ${q.reward_label}`}</span>
                      </button>
                    ) : (
                      <div className="w-full py-2 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.06] text-center text-xs font-medium text-[var(--text-muted)]">
                        In Progress ({progress} / {q.target_count})
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </main>
  )
}
