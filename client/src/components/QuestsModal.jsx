import { useMemo, useState } from 'react'
import { Sparkles, Trophy, ShoppingBag, Check, Lock, Coins, X } from 'lucide-react'
import MotionModal from './MotionModal'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import {
  COSMETIC_BANNERS,
  COSMETIC_FRAMES,
  QUEST_DEFINITIONS,
  getBannerStyle,
  getFrameMeta,
} from '../lib/cosmetics'

export default function QuestsModal({
  isOpen,
  onClose,
  questStats,
  initialTab = 'quests',
}) {
  const { profile, updateProfile, refreshProfile } = useAuth()
  const { toast } = useToast()

  const [tab, setTab] = useState(initialTab) // 'quests' | 'shop'
  const [shopFilter, setShopFilter] = useState('all') // 'all' | 'banner' | 'frame'
  const [busyId, setBusyId] = useState(null)

  const orbs = profile?.orbs ?? 0
  const unlocked = useMemo(() => new Set(profile?.unlocked_cosmetics || []), [profile?.unlocked_cosmetics])
  const completed = useMemo(() => new Set(profile?.completed_quests || []), [profile?.completed_quests])

  const questItems = useMemo(() => {
    return QUEST_DEFINITIONS.map((q) => {
      const progress = q.getProgress({ profile, ...questStats })
      const isClaimed = completed.has(q.id)
      const isReady = !isClaimed && progress >= q.target
      return { ...q, progress, isClaimed, isReady }
    })
  }, [profile, questStats, completed])

  const shopItems = useMemo(() => {
    const items = [...COSMETIC_BANNERS, ...COSMETIC_FRAMES]
    if (shopFilter === 'all') return items
    return items.filter((item) => item.kind === shopFilter)
  }, [shopFilter])

  const handleClaimQuest = async (quest) => {
    if (busyId || quest.isClaimed || !quest.isReady) return
    setBusyId(quest.id)
    try {
      const { data, error } = await supabase.rpc('claim_quest_reward', {
        p_quest_id: quest.id,
      })
      if (error) throw error
      await refreshProfile()
      if (data?.already_claimed) {
        toast.info('Quest reward already claimed.')
      } else {
        toast.success(`+${quest.reward} Orbs claimed!`)
      }
    } catch (err) {
      toast.error(err?.message || 'Could not claim quest reward.')
    } finally {
      setBusyId(null)
    }
  }

  const handleBuyOrEquip = async (item) => {
    if (busyId) return
    const isOwned = unlocked.has(item.id)
    const isEquipped =
      (item.kind === 'banner' && profile?.equipped_banner === item.id) ||
      (item.kind === 'frame' && profile?.equipped_frame === item.id)

    setBusyId(item.id)
    try {
      if (isEquipped) {
        await updateProfile(
          item.kind === 'banner' ? { equipped_banner: null } : { equipped_frame: null }
        )
        toast.info(`Unequipped ${item.name}`)
      } else if (isOwned) {
        await updateProfile(
          item.kind === 'banner' ? { equipped_banner: item.id } : { equipped_frame: item.id }
        )
        toast.success(`Equipped ${item.name}!`)
      } else {
        if (orbs < item.price) {
          toast.error(`Need ${item.price - orbs} more Orbs. Complete Quests to earn Orbs!`)
          return
        }
        const { error } = await supabase.rpc('purchase_cosmetic', {
          p_item_id: item.id,
          p_equip: true,
        })
        if (error) throw error
        await refreshProfile()
        toast.success(`Unlocked & equipped ${item.name}!`)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to update cosmetic.')
    } finally {
      setBusyId(null)
    }
  }

  const equippedFrame = getFrameMeta(profile?.equipped_frame)

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-2xl" ariaLabel="Quests and Cosmetic Shop">
      <div className="flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-[var(--bg-surface)] border-b border-white/[0.06] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-[8px] bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)]">
              <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-bright)]">Kord Quests &amp; Shop</h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Complete quests to earn Orbs, then unlock profile banners &amp; avatar frames
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--warning)]/15 border border-[var(--warning)]/30 text-[var(--warning)] text-xs font-bold tabular-nums">
              <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{orbs} Orbs</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quests modal"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Live Profile Preview Strip */}
        <div className="px-5 py-3 bg-[var(--bg-base)] border-b border-white/[0.06] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-11 w-11 rounded-full bg-[var(--bg-elevated)] text-[var(--text-bright)] text-xs font-bold uppercase flex items-center justify-center overflow-hidden shrink-0"
              style={equippedFrame?.ringStyle || undefined}
            >
              {profile?.avatar ? (
                <img src={profile.avatar} alt={profile.username} className="h-full w-full object-cover" />
              ) : (
                profile?.username?.slice(0, 2) || '?'
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text-bright)] truncate">
                {profile?.username || 'You'}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                Banner: {COSMETIC_BANNERS.find((b) => b.id === profile?.equipped_banner)?.name || 'Default'} · Frame:{' '}
                {equippedFrame?.name || 'None'}
              </p>
            </div>
          </div>
          <div
            className="h-10 w-36 rounded-[6px] border border-white/10 shrink-0"
            style={getBannerStyle(profile?.equipped_banner, profile?.banner_color)}
            aria-hidden="true"
          />
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[var(--bg-surface)]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab('quests')}
              className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] ${
                tab === 'quests'
                  ? 'border-[var(--accent)] text-[var(--text-bright)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-normal)]'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quests</span>
              {questItems.some((q) => q.isReady) && (
                <span className="h-2 w-2 rounded-full bg-[var(--success)]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('shop')}
              className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] ${
                tab === 'shop'
                  ? 'border-[var(--accent)] text-[var(--text-bright)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-normal)]'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cosmetic Shop</span>
            </button>
          </div>

          {tab === 'shop' && (
            <div className="flex items-center gap-1 pb-2">
              {[
                { id: 'all', label: 'All' },
                { id: 'banner', label: 'Banners' },
                { id: 'frame', label: 'Frames' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setShopFilter(f.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] ${
                    shopFilter === f.id
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[var(--bg-elevated)]">
          {tab === 'quests' ? (
            questItems.map((quest) => {
              const pct = Math.round((quest.progress / quest.target) * 100)
              return (
                <div
                  key={quest.id}
                  className="p-3.5 rounded-[8px] bg-[var(--bg-surface)] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-[var(--text-bright)]">{quest.title}</h3>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--warning)]/15 text-[var(--warning)] text-[10px] font-bold">
                        +{quest.reward} Orbs
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">{quest.description}</p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-base)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent)] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                        {quest.progress}/{quest.target}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!quest.isReady || quest.isClaimed || busyId === quest.id}
                    onClick={() => handleClaimQuest(quest)}
                    className={`px-3.5 py-2 rounded-[4px] text-xs font-semibold shrink-0 transition-colors flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] ${
                      quest.isClaimed
                        ? 'bg-[var(--bg-base)] text-[var(--success)] border border-[var(--success)]/30 cursor-default'
                        : quest.isReady
                          ? 'bg-[var(--success)] hover:opacity-90 text-white'
                          : 'bg-[var(--bg-base)] text-[var(--text-muted)] border border-white/[0.06] cursor-not-allowed'
                    }`}
                  >
                    {quest.isClaimed ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Claimed</span>
                      </>
                    ) : quest.isReady ? (
                      <span>{busyId === quest.id ? 'Claiming...' : 'Claim Orbs'}</span>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>In Progress</span>
                      </>
                    )}
                  </button>
                </div>
              )
            })
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {shopItems.map((item) => {
                const isOwned = unlocked.has(item.id)
                const isEquipped =
                  (item.kind === 'banner' && profile?.equipped_banner === item.id) ||
                  (item.kind === 'frame' && profile?.equipped_frame === item.id)
                const canAfford = orbs >= item.price

                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-[8px] bg-[var(--bg-surface)] border border-white/[0.06] flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      {item.kind === 'banner' ? (
                        <div
                          className="h-20 w-full rounded-[6px] border border-white/10"
                          style={item.style}
                          aria-hidden="true"
                        />
                      ) : (
                        <div className="h-20 w-full rounded-[6px] bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-center">
                          <div
                            className="h-12 w-12 rounded-full bg-[var(--bg-elevated)] text-[var(--text-bright)] text-sm font-bold uppercase flex items-center justify-center overflow-hidden"
                            style={item.ringStyle}
                          >
                            {profile?.avatar ? (
                              <img src={profile.avatar} alt="" className="h-full w-full object-cover" />
                            ) : (
                              profile?.username?.slice(0, 2) || 'K'
                            )}
                          </div>
                        </div>
                      )}

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[var(--text-bright)]">{item.name}</h3>
                          <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--bg-base)] text-[var(--text-muted)]">
                            {item.kind}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.description}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === item.id || (!isOwned && !canAfford)}
                      onClick={() => handleBuyOrEquip(item)}
                      className={`w-full py-2 rounded-[4px] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] ${
                        isEquipped
                          ? 'bg-[var(--bg-base)] text-[var(--text-normal)] border border-white/15 hover:border-white/30'
                          : isOwned
                            ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                            : canAfford
                              ? 'bg-[var(--warning)]/20 hover:bg-[var(--warning)]/30 text-[var(--warning)] border border-[var(--warning)]/40'
                              : 'bg-[var(--bg-base)] text-[var(--text-muted)] border border-white/[0.06] opacity-70 cursor-not-allowed'
                      }`}
                    >
                      {busyId === item.id ? (
                        <span>Saving...</span>
                      ) : isEquipped ? (
                        <span>Equipped (Click to Unequip)</span>
                      ) : isOwned ? (
                        <span>Equip {item.kind === 'banner' ? 'Banner' : 'Frame'}</span>
                      ) : (
                        <>
                          <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Buy for {item.price} Orbs</span>
                        </>
                      )}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </MotionModal>
  )
}
