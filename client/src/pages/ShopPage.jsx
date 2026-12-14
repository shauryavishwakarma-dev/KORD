import { useMemo, useState } from 'react'
import { ShoppingBag, Sparkles, Check, Lock, Compass, BarChart3 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import {
  COSMETIC_BADGES,
  COSMETIC_FRAMES,
  PROFILE_EFFECTS,
  getFrameMeta,
  getProfileEffectMeta,
} from '../lib/cosmetics'

export default function ShopPage({ unlockedCosmetics = [], onGoToQuests }) {
  const { profile, updateProfile } = useAuth()
  const { toast } = useToast()
  const [filter, setFilter] = useState('all') // 'all' | 'avatar_decoration' | 'profile_effect' | 'badge'
  const [busyId, setBusyId] = useState(null)

  const unlockedSet = useMemo(() => {
    const s = new Set(profile?.unlocked_cosmetics || [])
    for (const c of unlockedCosmetics) s.add(c.cosmetic_id)
    return s
  }, [profile?.unlocked_cosmetics, unlockedCosmetics])

  const items = useMemo(() => {
    const all = [
      ...COSMETIC_FRAMES.map((f) => ({ ...f, category: 'avatar_decoration' })),
      ...PROFILE_EFFECTS.map((e) => ({ ...e, category: 'profile_effect' })),
      ...COSMETIC_BADGES.map((b) => ({ ...b, category: 'badge' })),
    ]
    if (filter === 'all') return all
    return all.filter((i) => i.category === filter)
  }, [filter])

  const handleEquip = async (item) => {
    if (!profile?.id || busyId) return
    setBusyId(item.id)
    try {
      if (item.category === 'avatar_decoration') {
        const equipped = profile.avatar_decoration === item.id || profile.equipped_frame === item.id
        await updateProfile({
          avatar_decoration: equipped ? null : item.id,
          equipped_frame: equipped ? null : item.id,
        })
        toast.success(equipped ? `Unequipped ${item.name}` : `Equipped ${item.name}!`)
      } else if (item.category === 'profile_effect') {
        const equipped = profile.profile_effect === item.id
        await updateProfile({ profile_effect: equipped ? null : item.id })
        toast.success(equipped ? `Unequipped ${item.name}` : `Equipped ${item.name}!`)
      } else {
        toast.info(`${item.name} badge is displayed automatically on your profile!`)
      }
    } catch (err) {
      toast.error(err?.message || 'Could not update cosmetic')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <main id="main-content" className="flex-1 h-full bg-[var(--bg-canvas)] overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="rounded-[10px] bg-[var(--bg-surface)] border border-white/[0.08] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--warning)]">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>Rewards &amp; Cosmetics Gallery</span>
            </div>
            <h1 className="text-2xl font-bold text-[var(--text-bright)]">Customize Your Identity</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Equip unlocked Avatar Decorations, Profile Effects, and Badges earned from Kord Quests.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToQuests}
            className="px-4 py-2 rounded-[6px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Earn More in Quests</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Rewards' },
            { id: 'avatar_decoration', label: 'Avatar Decorations' },
            { id: 'profile_effect', label: 'Profile Effects' },
            { id: 'badge', label: 'Badges' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                filter === f.id
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const isUnlocked = unlockedSet.has(item.id)
            const isEquipped =
              (item.category === 'avatar_decoration' &&
                (profile?.avatar_decoration === item.id || profile?.equipped_frame === item.id)) ||
              (item.category === 'profile_effect' && profile?.profile_effect === item.id)

            const frameMeta = item.category === 'avatar_decoration' ? getFrameMeta(item.id) : null
            const effectMeta = item.category === 'profile_effect' ? getProfileEffectMeta(item.id) : null

            return (
              <div
                key={item.id}
                className="rounded-[8px] bg-[var(--bg-surface)] border border-white/[0.08] p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="h-24 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-center relative overflow-hidden">
                    {effectMeta && <div className="absolute inset-0" style={effectMeta.overlayStyle} />}
                    {item.category === 'badge' ? (
                      item.id === 'pioneer' ? (
                        <Compass className="h-8 w-8 text-[var(--accent)]" aria-hidden="true" />
                      ) : (
                        <BarChart3 className="h-8 w-8 text-[var(--warning)]" aria-hidden="true" />
                      )
                    ) : (
                      <div
                        className="h-14 w-14 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center text-sm font-bold text-[var(--text-bright)] overflow-hidden"
                        style={frameMeta?.ringStyle}
                      >
                        {profile?.avatar ? (
                          <img src={profile.avatar} alt="" className="h-full w-full object-cover" />
                        ) : (
                          profile?.username?.slice(0, 2).toUpperCase() || 'K'
                        )}
                      </div>
                    )}
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--text-bright)]">{item.name}</h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">{item.description}</p>
                  </div>
                </div>

                {isUnlocked ? (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleEquip(item)}
                    className={`w-full py-2 rounded-[4px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      isEquipped
                        ? 'bg-[var(--bg-base)] text-[var(--success)] border border-[var(--success)]/40'
                        : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEquipped ? 'Equipped (Unequip)' : 'Equip'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onGoToQuests}
                    className="w-full py-2 rounded-[4px] bg-[var(--bg-base)] border border-white/10 text-xs font-semibold text-[var(--text-normal)] hover:text-white inline-flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unlock via Quest</span>
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </main>
  )
}
