import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import {
  ShoppingBag,
  Search,
  Check,
  History,
  X,
  ArrowRight,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { brand } from '../config/brand'
import DecoratedAvatar from '../components/DecoratedAvatar'
import ProfileEffectOverlay from '../components/ProfileEffectOverlay'
import OrbIcon from '../components/icons/OrbIcon'
import BadgeArtwork from '../components/icons/BadgeArtwork'
import {
  ALL_SHOP_CATALOG,
  RARITY_META,
  getBannerStyle,
} from '../lib/cosmetics'

const BADGE_DESCRIPTIONS = {
  'badge-orb-hunter': 'Earned from your first Orb milestones.',
  'badge-night-owl': 'For late-night builders and voice regulars.',
  'badge-huddle-legend': 'Awarded to frequent voice & video hosts.',
  'badge-streak-master': 'Unlocked by keeping a daily quest streak.',
  'badge-void-walker': 'Rare obsidian crest for top collectors.',
  'badge-kord-sovereign': 'Highest-tier profile crest on the platform.',
}

const LEGACY_COSMETIC_ALIASES = {
  'pulse-ring': 'dec-pulse-ring',
  'frame-pulse': 'dec-pulse-ring',
  'aurora-glow': 'fx-aurora-glow',
  'cyber-grid': 'dec-cyber-grid',
  'solar-flare': 'dec-solar-flare',
  pioneer: 'badge-orb-hunter',
  'badge-pioneer': 'badge-orb-hunter',
  'decision-maker': 'badge-streak-master',
}

export default function ShopPage({
  shopItems = [],
  unlockedCosmetics = [],
  onRefreshShop,
  onGoToQuests,
}) {
  const { user, profile, updateProfile, refreshProfile } = useAuth()
  const { toast } = useToast()

  const [category, setCategory] = useState('all') // 'all' | 'avatar_decoration' | 'profile_effect' | 'nameplate' | 'badge' | 'owned'
  const [rarity, setRarity] = useState('all')
  const [query, setQuery] = useState('')
  const [previewItem, setPreviewItem] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [transactions, setTransactions] = useState([])
  const tryOnTitleId = useId()
  const tryOnRef = useRef(null)

  const catalog = useMemo(() => {
    if (shopItems.length > 0) return shopItems
    return ALL_SHOP_CATALOG.map((item) => ({
      ...item,
      orb_price: item.price,
      css_class: item.cssClass,
    }))
  }, [shopItems])

  const ownedSet = useMemo(() => {
    const s = new Set()
    const addId = (raw) => {
      if (!raw) return
      s.add(raw)
      if (LEGACY_COSMETIC_ALIASES[raw]) s.add(LEGACY_COSMETIC_ALIASES[raw])
    }
    for (const id of profile?.unlocked_cosmetics || []) addId(id)
    for (const c of unlockedCosmetics) {
      addId(c.cosmetic_id)
      addId(c.item_id)
    }
    return s
  }, [profile?.unlocked_cosmetics, unlockedCosmetics])

  const ownedCatalogCount = useMemo(
    () => catalog.filter((item) => ownedSet.has(item.id)).length,
    [catalog, ownedSet]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return catalog.filter((item) => {
      const isOwned = ownedSet.has(item.id)
      if (category === 'owned' && !isOwned) return false
      if (category !== 'all' && category !== 'owned' && item.category !== category) return false
      if (rarity !== 'all' && item.rarity !== rarity) return false
      if (q && !item.name?.toLowerCase().includes(q) && !item.description?.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [catalog, ownedSet, category, rarity, query])

  const orbsBalance = profile?.orbs_balance ?? 0

  useEffect(() => {
    if (!historyOpen || !user?.id) return
    supabase
      .from('orb_transactions')
      .select('id, amount, reason, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => setTransactions(data || []))
  }, [historyOpen, user?.id])

  useEffect(() => {
    if (!previewItem) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPreviewItem(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [previewItem])

  const isItemEquipped = (item) => {
    if (!profile) return false
    if (item.category === 'avatar_decoration') return profile.avatar_decoration === item.id
    if (item.category === 'profile_effect') return profile.profile_effect === item.id
    if (item.category === 'nameplate') return profile.nameplate_style === item.id
    if (item.category === 'badge') {
      const badges = Array.isArray(profile.equipped_badges) ? profile.equipped_badges : []
      return badges.includes(item.id)
    }
    return false
  }

  const handleEquipToggle = async (item) => {
    if (!profile?.id || busyId) return
    const equipped = isItemEquipped(item)
    setBusyId(item.id)
    try {
      if (item.category === 'avatar_decoration') {
        await updateProfile({ avatar_decoration: equipped ? null : item.id })
      } else if (item.category === 'profile_effect') {
        await updateProfile({ profile_effect: equipped ? null : item.id })
      } else if (item.category === 'nameplate') {
        await updateProfile({ nameplate_style: equipped ? null : item.id })
      } else if (item.category === 'badge') {
        const cur = Array.isArray(profile.equipped_badges) ? profile.equipped_badges : []
        const next = equipped ? cur.filter((id) => id !== item.id) : [...cur.slice(-4), item.id]
        await updateProfile({ equipped_badges: next })
      }
      toast.success(equipped ? `Unequipped ${item.name}` : `Equipped ${item.name}!`)
    } catch (err) {
      toast.error(err?.message || 'Could not update cosmetic')
    } finally {
      setBusyId(null)
    }
  }

  const handlePurchase = async (item) => {
    if (!user?.id || busyId) return
    setBusyId(item.id)
    try {
      const { error } = await supabase.rpc('purchase_shop_item', {
        p_item_id: item.id,
      })
      if (error) throw error
      await Promise.all([refreshProfile(), onRefreshShop?.()])
      toast.success(`Purchased ${item.name}!`)
    } catch (err) {
      toast.error(err?.message || 'Purchase failed')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <main id="main-content" className="flex-1 w-full min-w-0 h-full bg-[var(--bg-canvas)] overflow-y-auto overflow-x-hidden py-6">
      <div className="max-w-6xl mx-auto px-6 space-y-6">
        {/* Top Shop Header */}
        <div className="rounded-[10px] bg-[var(--bg-surface)] border border-white/[0.08] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--warning)]">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>{brand.name} Cosmetics Shop · {catalog.length} Items</span>
            </div>
            <h1 className="text-2xl font-bold text-[var(--text-bright)]">
              Avatar Decorations, Profile Effects &amp; Nameplates
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Customize your profile with frames, effects, nameplates, and badges earned through daily quests.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 relative">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-[var(--text-bright)] text-sm font-semibold tabular-nums">
              <OrbIcon className="w-4 h-4" />
              <span>{orbsBalance} Orbs</span>
            </div>

            <button
              type="button"
              onClick={() => setHistoryOpen((o) => !o)}
              aria-label="Orb transaction history"
              className="px-3 py-2 rounded-[6px] bg-[var(--bg-base)] border border-white/10 text-xs font-semibold text-[var(--text-normal)] hover:text-white inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>History</span>
            </button>

            <button
              type="button"
              onClick={onGoToQuests}
              className="px-3.5 py-2 rounded-[6px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <span>Earn Orbs</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {historyOpen && (
              <div className="absolute right-0 top-12 w-80 rounded-[8px] bg-[var(--bg-elevated)] border border-white/10 shadow-2xl p-3 z-30 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[var(--text-bright)]">Recent Orb Transactions</p>
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(false)}
                    aria-label="Close history"
                    className="p-1 text-[var(--text-muted)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-white/[0.06]">
                  {transactions.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-4 text-center">No transactions yet.</p>
                  ) : (
                    transactions.map((tx) => (
                      <div key={tx.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--text-normal)] truncate">{tx.reason}</span>
                        <span
                          className={`font-mono font-semibold tabular-nums shrink-0 ${
                            tx.amount >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                          }`}
                        >
                          {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Category Tabs + Rarity + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 min-w-0">
            {[
              { id: 'all', label: 'All' },
              { id: 'avatar_decoration', label: 'Avatar Decorations' },
              { id: 'profile_effect', label: 'Profile Effects' },
              { id: 'nameplate', label: 'Nameplates' },
              { id: 'badge', label: 'Badges' },
              { id: 'owned', label: `Owned (${ownedCatalogCount})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  category === t.id
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <select
              value={rarity}
              onChange={(e) => setRarity(e.target.value)}
              aria-label="Filter by rarity"
              className="px-2.5 py-1.5 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <option value="all">All Rarities</option>
              <option value="common">Common</option>
              <option value="rare">Rare</option>
              <option value="epic">Epic</option>
              <option value="legendary">Legendary</option>
              <option value="mythic">Mythic</option>
            </select>

            <div className="relative min-w-0">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search cosmetics..."
                className="w-full sm:w-52 pl-8 pr-3 py-1.5 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              />
            </div>
          </div>
        </div>

        {/* 28-Item Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item, idx) => {
            const isOwned = ownedSet.has(item.id)
            const equipped = isItemEquipped(item)
            const rMeta = RARITY_META[item.rarity] || RARITY_META.common
            const badgeDef = ALL_SHOP_CATALOG.find((c) => c.id === item.id)

            return (
              <m.div
                key={item.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.14, delay: Math.min(idx * 0.02, 0.16) }}
                onClick={() => setPreviewItem(item)}
                className="cursor-pointer rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] hover:border-[var(--accent)]/60 transition-colors duration-150 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-3">
                  {/* Preview Stage */}
                  <div
                    className={`h-32 relative overflow-hidden rounded-md bg-[var(--bg-base)] border border-white/[0.06] flex flex-col items-center justify-center ${
                      item.category === 'badge' ? 'gap-2.5 px-3' : ''
                    }`}
                  >
                    {item.category === 'profile_effect' && (
                      <ProfileEffectOverlay effectId={item.id} />
                    )}
                    {item.category === 'avatar_decoration' && (
                      <DecoratedAvatar
                        src={profile?.avatar}
                        username={profile?.username}
                        decorationId={item.id}
                        sizeClass="h-14 w-14"
                        textClass="text-sm"
                      />
                    )}
                    {item.category === 'profile_effect' && (
                      <DecoratedAvatar
                        src={profile?.avatar}
                        username={profile?.username}
                        sizeClass="h-12 w-12"
                        textClass="text-xs"
                      />
                    )}
                    {item.category === 'nameplate' && (
                      <span className={`text-base font-bold ${item.css_class || item.cssClass}`}>
                        {profile?.username || 'User'}
                      </span>
                    )}
                    {item.category === 'badge' && (
                      <>
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              'radial-gradient(circle at 50% 40%, rgba(255,255,255,0.06) 0%, transparent 62%)',
                          }}
                        />
                        <BadgeArtwork
                          badgeId={item.id}
                          color={badgeDef?.color}
                          className="w-11 h-11 relative z-10"
                        />
                        <div className="relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-white/[0.06] max-w-full">
                          <span className="h-4 w-4 rounded-full bg-[var(--accent)]/25 text-[var(--accent)] text-[9px] font-bold flex items-center justify-center shrink-0">
                            {(profile?.username || 'U').slice(0, 1).toUpperCase()}
                          </span>
                          <span className="text-[11px] font-medium text-[var(--text-bright)] truncate">
                            @{profile?.username || 'username'}
                          </span>
                          <BadgeArtwork
                            badgeId={item.id}
                            color={badgeDef?.color}
                            className="w-3.5 h-3.5 shrink-0"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[var(--text-bright)] truncate">{item.name}</h2>
                      <span
                        className="text-[10px] font-medium tracking-wide uppercase shrink-0"
                        style={{ color: rMeta.color }}
                      >
                        {rMeta.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-0.5">
                      {BADGE_DESCRIPTIONS[item.id] || item.description}
                    </p>
                  </div>
                </div>

                <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                  {isOwned ? (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleEquipToggle(item)}
                      className={`w-full py-1.5 rounded-[4px] text-xs font-semibold inline-flex items-center justify-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                        equipped
                          ? 'bg-[var(--bg-base)] text-[var(--success)] border border-[var(--success)]/40'
                          : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{equipped ? 'Equipped' : 'Equip'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="w-full py-1.5 rounded-md bg-[var(--bg-base)] hover:bg-[var(--bg-row-hover)] border border-white/10 text-xs font-semibold text-[var(--text-bright)] tabular-nums inline-flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <OrbIcon className="w-3.5 h-3.5" />
                      <span>{item.orb_price ?? item.price} Orbs</span>
                    </button>
                  )}
                </div>
              </m.div>
            )
          })}

          {filtered.length === 0 && (
            <div className="col-span-full rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] p-10 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--text-bright)]">
                {category === 'owned' ? 'No owned cosmetics yet' : 'No cosmetics match this filter'}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {category === 'owned'
                  ? 'Complete Daily Quests to earn Orbs and unlock items in the Shop.'
                  : 'Try clearing your search or switching rarity filters.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Live Try-On Modal */}
      <AnimatePresence>
        {previewItem && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewItem(null)}
            className="fixed inset-0 z-[105] bg-black/75 flex items-center justify-center p-4"
          >
            <m.div
              ref={tryOnRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={tryOnTitleId}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-[10px] bg-[var(--bg-elevated)] border border-white/10 shadow-2xl overflow-hidden"
            >
              {/* Live Profile Card Try-On */}
              <div className="relative bg-[var(--bg-base)] border-b border-white/[0.06]">
                {previewItem.category === 'profile_effect' && (
                  <ProfileEffectOverlay effectId={previewItem.id} />
                )}
                <div
                  className="h-24"
                  style={getBannerStyle(null, profile?.banner_color, profile?.banner_url)}
                />
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Close try-on preview"
                  className="absolute top-3 right-3 z-20 p-1.5 rounded-full bg-black/50 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="px-5 pb-4 relative z-20">
                  <div className="-mt-10 mb-2 inline-block">
                    <DecoratedAvatar
                      src={profile?.avatar}
                      username={profile?.username}
                      decorationId={
                        previewItem.category === 'avatar_decoration'
                          ? previewItem.id
                          : profile?.avatar_decoration
                      }
                      sizeClass="h-16 w-16"
                      textClass="text-lg"
                      borderClass="border-4 border-[var(--bg-base)]"
                    />
                  </div>
                  <p
                    className={`text-base font-bold text-[var(--text-bright)] ${
                      previewItem.category === 'nameplate'
                        ? previewItem.css_class || previewItem.cssClass
                        : ''
                    }`}
                  >
                    {profile?.username || 'You'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">Live Try-On Preview</p>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <h2 id={tryOnTitleId} className="text-lg font-bold text-[var(--text-bright)]">
                    {previewItem.name}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-1">{previewItem.description}</p>
                </div>

                {ownedSet.has(previewItem.id) ? (
                  <button
                    type="button"
                    disabled={busyId === previewItem.id}
                    onClick={() => handleEquipToggle(previewItem)}
                    className="w-full py-2.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    {isItemEquipped(previewItem) ? 'Unequip' : `Equip ${previewItem.name}`}
                  </button>
                ) : orbsBalance >= (previewItem.orb_price ?? previewItem.price) ? (
                  <button
                    type="button"
                    disabled={busyId === previewItem.id}
                    onClick={() => handlePurchase(previewItem)}
                    className="w-full py-2.5 rounded-md bg-[var(--success)] text-white text-xs font-semibold tabular-nums inline-flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <OrbIcon className="w-4 h-4" />
                    <span>
                      {busyId === previewItem.id
                        ? 'Purchasing...'
                        : `Buy for ${previewItem.orb_price ?? previewItem.price} Orbs`}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewItem(null)
                      onGoToQuests?.()
                    }}
                    className="w-full py-2.5 rounded-[4px] bg-[var(--bg-base)] border border-[var(--warning)]/40 text-[var(--warning)] text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    Need {(previewItem.orb_price ?? previewItem.price) - orbsBalance} more Orbs → Go to Quests
                  </button>
                )}
              </div>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </main>
  )
}
