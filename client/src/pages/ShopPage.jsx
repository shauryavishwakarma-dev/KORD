import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import {
  ShoppingBag,
  Search,
  Check,
  History,
  X,
  ArrowRight,
  Shuffle,
  Layers,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { brand } from '../config/brand'
import DecoratedAvatar from '../components/DecoratedAvatar'
import ProfileEffectOverlay from '../components/ProfileEffectOverlay'
import ProfileFrameOverlay from '../components/ProfileFrameOverlay'
import OrbIcon from '../components/icons/OrbIcon'
import BadgeArtwork from '../components/icons/BadgeArtwork'
import {
  ALL_SHOP_CATALOG,
  RARITY_META,
  SHOP_BUNDLES,
  getBannerStyle,
  getNameplateCssClass,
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

const RARITY_RANK = { common: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 }

const CATEGORIES = [
  { id: 'all', label: 'Shop All' },
  { id: 'avatar_decoration', label: 'Avatar Decorations' },
  { id: 'nameplate', label: 'Nameplates' },
  { id: 'profile_effect', label: 'Profile Effects' },
  { id: 'profile_frame', label: 'Profile Frames' },
  { id: 'bundles', label: 'Bundles' },
  { id: 'badge', label: 'Badges' },
]

function normalizeBundle(b) {
  return {
    id: b.id,
    name: b.name,
    description: b.description,
    pieceCount: b.piece_count ?? b.pieceCount ?? (b.item_ids || b.itemIds || []).length,
    itemIds: b.item_ids ?? b.itemIds ?? [],
    originalOrbs: b.original_orbs ?? b.originalOrbs ?? 0,
    bundleOrbs: b.bundle_orbs ?? b.bundleOrbs ?? 0,
    discountPercent: b.discount_percent ?? b.discountPercent ?? 20,
    bannerAccent: b.banner_accent ?? b.bannerAccent ?? '#6366f1',
  }
}

export default function ShopPage({
  shopItems = [],
  shopBundles = [],
  unlockedCosmetics = [],
  onRefreshShop,
  onGoToQuests,
}) {
  const { user, profile, updateProfile, refreshProfile } = useAuth()
  const { toast } = useToast()

  const [category, setCategory] = useState('all')
  const [rarity, setRarity] = useState('all')
  const [sortBy, setSortBy] = useState('featured')
  const [shuffleSeed, setShuffleSeed] = useState(0)
  const [query, setQuery] = useState('')
  const [hoveredId, setHoveredId] = useState(null)
  const [previewItem, setPreviewItem] = useState(null)
  const [previewBundle, setPreviewBundle] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [transactions, setTransactions] = useState([])
  const tryOnTitleId = useId()
  const tryOnRef = useRef(null)

  const catalog = useMemo(() => {
    const base =
      shopItems.length > 0
        ? shopItems
        : ALL_SHOP_CATALOG.map((item) => ({
            ...item,
            orb_price: item.price,
            css_class: item.cssClass,
          }))
    // Merge local metadata (overlayUrl, animPreset, color) so DB rows still have rich fields
    const byId = new Map(ALL_SHOP_CATALOG.map((c) => [c.id, c]))
    return base.map((item) => {
      const local = byId.get(item.id)
      return local ? { ...local, ...item, css_class: item.css_class || local.cssClass } : item
    })
  }, [shopItems])

  const catalogById = useMemo(() => new Map(catalog.map((c) => [c.id, c])), [catalog])

  const bundles = useMemo(() => {
    const raw = shopBundles.length > 0 ? shopBundles : SHOP_BUNDLES
    return raw.map(normalizeBundle)
  }, [shopBundles])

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

  const trendingItems = useMemo(() => {
    const featuredIds = [
      'fallen-wings',
      'eclipse-waltz',
      'frame-violet-rift',
      'celestial-halo',
      'spirit-kitsune',
      'frame-obsidian-sovereign',
      'fx-plasma-storm',
      'np-royal-gold',
    ]
    return featuredIds.map((id) => catalogById.get(id)).filter(Boolean)
  }, [catalogById])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = catalog.filter((item) => {
      const isOwned = ownedSet.has(item.id)
      if (category === 'owned' && !isOwned) return false
      if (category === 'bundles') return false
      if (category !== 'all' && category !== 'owned' && item.category !== category) return false
      if (rarity !== 'all' && item.rarity !== rarity) return false
      if (q && !item.name?.toLowerCase().includes(q) && !item.description?.toLowerCase().includes(q)) {
        return false
      }
      return true
    })

    if (sortBy === 'price_asc') {
      list.sort((a, b) => (a.orb_price ?? a.price) - (b.orb_price ?? b.price))
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (b.orb_price ?? b.price) - (a.orb_price ?? a.price))
    } else if (sortBy === 'rarity') {
      list.sort((a, b) => (RARITY_RANK[b.rarity] || 0) - (RARITY_RANK[a.rarity] || 0))
    } else if (shuffleSeed > 0) {
      // Deterministic Fisher-Yates using shuffleSeed
      let s = shuffleSeed
      for (let i = list.length - 1; i > 0; i--) {
        s = (s * 1664525 + 1013904223) % 4294967296
        const j = s % (i + 1)
        ;[list[i], list[j]] = [list[j], list[i]]
      }
    }
    return list
  }, [catalog, ownedSet, category, rarity, query, sortBy, shuffleSeed])

  const filteredBundles = useMemo(() => {
    const q = query.trim().toLowerCase()
    return bundles.filter((b) => {
      if (!q) return true
      return b.name.toLowerCase().includes(q) || b.description.toLowerCase().includes(q)
    })
  }, [bundles, query])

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
    if (!previewItem && !previewBundle) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPreviewItem(null)
        setPreviewBundle(null)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [previewItem, previewBundle])

  const isItemEquipped = (item) => {
    if (!profile) return false
    if (item.category === 'avatar_decoration') return profile.avatar_decoration === item.id
    if (item.category === 'profile_effect') return profile.profile_effect === item.id
    if (item.category === 'profile_frame') return profile.profile_frame === item.id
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
      } else if (item.category === 'profile_frame') {
        await updateProfile({ profile_frame: equipped ? null : item.id })
      } else if (item.category === 'nameplate') {
        await updateProfile({ nameplate_style: equipped ? null : item.id })
      } else if (item.category === 'badge') {
        const cur = Array.isArray(profile.equipped_badges) ? profile.equipped_badges : []
        const next = equipped ? cur.filter((id) => id !== item.id) : [...cur.slice(-4), item.id]
        await updateProfile({ equipped_badges: next })
      }
      toast.success(equipped ? `Unequipped ${item.name}` : `Equipped ${item.name}`)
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
      toast.success(`Purchased ${item.name}`)
    } catch (err) {
      toast.error(err?.message || 'Purchase failed')
    } finally {
      setBusyId(null)
    }
  }

  const getBundlePricing = (bundle) => {
    const missingIds = bundle.itemIds.filter((id) => !ownedSet.has(id))
    const ownedCount = bundle.itemIds.length - missingIds.length
    const allOwned = missingIds.length === 0
    if (allOwned) {
      return { finalPrice: 0, ownedCount, allOwned: true, missingIds }
    }
    const finalPrice =
      ownedCount === 0
        ? bundle.bundleOrbs
        : Math.max(
            1,
            Math.round((bundle.bundleOrbs * missingIds.length) / Math.max(1, bundle.itemIds.length))
          )
    return { finalPrice, ownedCount, allOwned: false, missingIds }
  }

  const handlePurchaseBundle = async (bundle) => {
    if (!user?.id || busyId) return
    setBusyId(bundle.id)
    try {
      const { error } = await supabase.rpc('purchase_shop_bundle', {
        p_bundle_id: bundle.id,
      })
      if (error) throw error
      await Promise.all([refreshProfile(), onRefreshShop?.()])
      toast.success(`Unlocked ${bundle.name}`)
    } catch (err) {
      toast.error(err?.message || 'Bundle purchase failed')
    } finally {
      setBusyId(null)
    }
  }

  const handleEquipBundle = async (bundle) => {
    if (!profile?.id || busyId) return
    setBusyId(bundle.id)
    try {
      const patch = {}
      for (const id of bundle.itemIds) {
        const item = catalogById.get(id)
        if (!item) continue
        if (item.category === 'avatar_decoration') patch.avatar_decoration = item.id
        else if (item.category === 'profile_frame') patch.profile_frame = item.id
        else if (item.category === 'profile_effect') patch.profile_effect = item.id
        else if (item.category === 'nameplate') patch.nameplate_style = item.id
      }
      await updateProfile(patch)
      toast.success(`Equipped ${bundle.name}`)
    } catch (err) {
      toast.error(err?.message || 'Could not equip bundle')
    } finally {
      setBusyId(null)
    }
  }

  // Resolve active preview state for Try-On modal (supports single item or full bundle)
  const tryOnItems = useMemo(() => {
    if (previewBundle) {
      return previewBundle.itemIds.map((id) => catalogById.get(id)).filter(Boolean)
    }
    return previewItem ? [previewItem] : []
  }, [previewBundle, previewItem, catalogById])

  const tryOnDecoration =
    tryOnItems.find((i) => i.category === 'avatar_decoration')?.id ?? profile?.avatar_decoration
  const tryOnFrame =
    tryOnItems.find((i) => i.category === 'profile_frame')?.id ?? profile?.profile_frame
  const tryOnEffect =
    tryOnItems.find((i) => i.category === 'profile_effect')?.id ?? profile?.profile_effect
  const tryOnNameplateItem = tryOnItems.find((i) => i.category === 'nameplate')
  const tryOnNameplateClass = tryOnNameplateItem
    ? tryOnNameplateItem.css_class || tryOnNameplateItem.cssClass
    : getNameplateCssClass(profile?.nameplate_style)

  const renderBundleCard = (bundle, idx = 0) => {
    const { finalPrice, ownedCount, allOwned } = getBundlePricing(bundle)
    const items = bundle.itemIds.map((id) => catalogById.get(id)).filter(Boolean)
    const decItem = items.find((i) => i.category === 'avatar_decoration')
    const frameItem = items.find((i) => i.category === 'profile_frame')
    const fxItem = items.find((i) => i.category === 'profile_effect')
    const npItem = items.find((i) => i.category === 'nameplate')
    const isHovered = hoveredId === bundle.id

    return (
      <m.div
        key={bundle.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.14, delay: Math.min(idx * 0.03, 0.12) }}
        onMouseEnter={() => setHoveredId(bundle.id)}
        onMouseLeave={() => setHoveredId((prev) => (prev === bundle.id ? null : prev))}
        onClick={() => {
          setPreviewItem(null)
          setPreviewBundle(bundle)
        }}
        className="cursor-pointer rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] hover:border-[var(--accent)]/60 transition-colors duration-150 p-4 flex flex-col justify-between gap-3"
      >
        <div className="space-y-3">
          {/* Live Full-Set Preview Stage */}
          <div className="h-36 relative overflow-hidden rounded-md bg-[var(--bg-base)] border border-white/[0.06] flex flex-col items-center justify-center gap-2 px-3">
            {fxItem && <ProfileEffectOverlay effectId={fxItem.id} />}
            {frameItem && <ProfileFrameOverlay frameId={frameItem.id} />}
            <div className="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/65 border border-white/10 text-[10px] font-semibold text-zinc-100 tabular-nums">
              <Layers className="w-3 h-3 text-[var(--accent)]" aria-hidden="true" />
              <span>{bundle.pieceCount}pc Set</span>
            </div>
            <div className="absolute top-2.5 right-2.5 z-20 px-2 py-0.5 rounded bg-[var(--success)]/20 border border-[var(--success)]/40 text-[10px] font-bold text-[var(--success)] tabular-nums">
              -{bundle.discountPercent}%
            </div>

            <div className="relative z-10">
              <DecoratedAvatar
                src={profile?.avatar}
                username={profile?.username}
                decorationId={decItem?.id}
                animate={isHovered}
                sizeClass="h-14 w-14"
                textClass="text-sm"
              />
            </div>
            <span
              className={`relative z-10 text-xs font-semibold text-[var(--text-bright)] ${
                npItem ? npItem.css_class || npItem.cssClass : ''
              }`}
            >
              {profile?.username || 'You'}
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-bright)] truncate">{bundle.name}</h3>
              {ownedCount > 0 && !allOwned && (
                <span className="text-[10px] font-medium text-[var(--text-muted)] shrink-0 tabular-nums">
                  {ownedCount}/{bundle.pieceCount} owned
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-0.5">
              {bundle.description}
            </p>
          </div>
        </div>

        <div className="pt-1" onClick={(e) => e.stopPropagation()}>
          {allOwned ? (
            <button
              type="button"
              disabled={busyId === bundle.id}
              onClick={() => handleEquipBundle(bundle)}
              className="w-full py-1.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Equip Full Set</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setPreviewItem(null)
                setPreviewBundle(bundle)
              }}
              className="w-full py-1.5 rounded-md bg-[var(--bg-base)] hover:bg-[var(--bg-row-hover)] border border-white/10 text-xs font-semibold text-[var(--text-bright)] tabular-nums inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <OrbIcon className="w-3.5 h-3.5" />
              <span>{finalPrice} Orbs</span>
              <span className="text-[11px] text-[var(--text-muted)] line-through">
                {bundle.originalOrbs}
              </span>
            </button>
          )}
        </div>
      </m.div>
    )
  }

  const renderItemCard = (item, idx = 0, compact = false) => {
    const isOwned = ownedSet.has(item.id)
    const equipped = isItemEquipped(item)
    const rMeta = RARITY_META[item.rarity] || RARITY_META.common
    const badgeDef = ALL_SHOP_CATALOG.find((c) => c.id === item.id)
    const isHovered = hoveredId === item.id

    return (
      <m.div
        key={item.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.14, delay: Math.min(idx * 0.02, 0.16) }}
        onMouseEnter={() => setHoveredId(item.id)}
        onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
        onClick={() => {
          setPreviewBundle(null)
          setPreviewItem(item)
        }}
        className={`cursor-pointer rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] hover:border-[var(--accent)]/60 transition-colors duration-150 p-4 flex flex-col justify-between gap-3 ${
          compact ? 'w-64 shrink-0' : ''
        }`}
      >
        <div className="space-y-3">
          {/* Preview Stage */}
          <div
            className={`h-32 relative overflow-hidden rounded-md bg-[var(--bg-base)] border border-white/[0.06] flex flex-col items-center justify-center ${
              item.category === 'badge' ? 'gap-2.5 px-3' : ''
            }`}
          >
            {item.category === 'profile_effect' && <ProfileEffectOverlay effectId={item.id} />}
            {item.category === 'profile_frame' && <ProfileFrameOverlay frameId={item.id} />}
            {item.category === 'avatar_decoration' && (
              <DecoratedAvatar
                src={profile?.avatar}
                username={profile?.username}
                decorationId={item.id}
                animate={isHovered}
                sizeClass="h-14 w-14"
                textClass="text-sm"
              />
            )}
            {(item.category === 'profile_effect' || item.category === 'profile_frame') && (
              <div className="relative z-10 flex flex-col items-center gap-1.5">
                <DecoratedAvatar
                  src={profile?.avatar}
                  username={profile?.username}
                  sizeClass="h-11 w-11"
                  textClass="text-xs"
                />
                {item.category === 'profile_frame' && (
                  <span className="text-[11px] font-medium text-[var(--text-normal)]">
                    {profile?.username || 'You'}
                  </span>
                )}
              </div>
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
                <BadgeArtwork badgeId={item.id} color={badgeDef?.color} className="w-11 h-11 relative z-10" />
                <div className="relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-white/[0.06] max-w-full">
                  <span className="h-4 w-4 rounded-full bg-[var(--accent)]/25 text-[var(--accent)] text-[9px] font-bold flex items-center justify-center shrink-0">
                    {(profile?.username || 'U').slice(0, 1).toUpperCase()}
                  </span>
                  <span className="text-[11px] font-medium text-[var(--text-bright)] truncate">
                    @{profile?.username || 'username'}
                  </span>
                  <BadgeArtwork badgeId={item.id} color={badgeDef?.color} className="w-3.5 h-3.5 shrink-0" />
                </div>
              </>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-bright)] truncate">{item.name}</h3>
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
              onClick={() => {
                setPreviewBundle(null)
                setPreviewItem(item)
              }}
              className="w-full py-1.5 rounded-md bg-[var(--bg-base)] hover:bg-[var(--bg-row-hover)] border border-white/10 text-xs font-semibold text-[var(--text-bright)] tabular-nums inline-flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <OrbIcon className="w-3.5 h-3.5" />
              <span>{item.orb_price ?? item.price} Orbs</span>
            </button>
          )}
        </div>
      </m.div>
    )
  }

  return (
    <main
      id="main-content"
      className="flex-1 w-full min-w-0 h-full bg-[var(--bg-canvas)] overflow-y-auto overflow-x-hidden py-6"
    >
      <div className="max-w-6xl mx-auto px-6 space-y-6">
        {/* Top Shop Header */}
        <div className="rounded-[10px] bg-[var(--bg-surface)] border border-white/[0.08] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--warning)]">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>
                {brand.name} Cosmetics Shop · {catalog.length} Items · {bundles.length} Bundles
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-[var(--text-bright)]">
              Decorations, Frames, Effects &amp; Bundles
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

        {/* Category Tabs + Sort + Rarity + Shuffle + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 min-w-0">
            {[...CATEGORIES, { id: 'owned', label: `Owned (${ownedCatalogCount})` }].map((t) => (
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
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort cosmetics"
              className="px-2.5 py-1.5 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rarity">Rarity</option>
            </select>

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

            <button
              type="button"
              onClick={() => {
                setSortBy('featured')
                setShuffleSeed((s) => s + 1)
              }}
              aria-label="Shuffle catalog"
              className="px-2.5 py-1.5 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-xs font-medium text-[var(--text-normal)] hover:text-white inline-flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Shuffle</span>
            </button>

            <div className="relative min-w-0">
              <Search
                className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search cosmetics..."
                className="w-full sm:w-48 pl-8 pr-3 py-1.5 rounded-[4px] bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              />
            </div>
          </div>
        </div>

        {/* Shop All: Featured Bundles + Trending Strip */}
        {category === 'all' && !query.trim() && rarity === 'all' && (
          <>
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--text-bright)]">
                  Featured Bundles
                </h2>
                <button
                  type="button"
                  onClick={() => setCategory('bundles')}
                  className="text-xs font-medium text-[var(--accent)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded"
                >
                  View all bundles
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bundles.slice(0, 2).map((b, i) => renderBundleCard(b, i))}
              </div>
            </section>

            <section className="space-y-3 min-w-0">
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--text-bright)]">
                Trending Now
              </h2>
              <div className="flex gap-4 overflow-x-auto pb-2">
                {trendingItems.map((item, i) => renderItemCard(item, i, true))}
              </div>
            </section>
          </>
        )}

        {/* Bundles Tab */}
        {category === 'bundles' && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--text-bright)]">
              Discounted Sets &amp; Bundles
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBundles.map((b, i) => renderBundleCard(b, i))}
            </div>
          </section>
        )}

        {/* Main Item Grid */}
        {category !== 'bundles' && (
          <section className="space-y-3">
            {category === 'all' && (
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--text-bright)]">
                All Cosmetics
              </h2>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((item, idx) => renderItemCard(item, idx, false))}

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
          </section>
        )}
      </div>

      {/* Interactive Live Try-On Modal (Individual Item or Full Bundle) */}
      <AnimatePresence>
        {(previewItem || previewBundle) && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setPreviewItem(null)
              setPreviewBundle(null)
            }}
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
              className="relative w-full max-w-md rounded-[10px] bg-[var(--bg-elevated)] border border-white/10 shadow-2xl overflow-hidden"
            >
              <ProfileFrameOverlay frameId={tryOnFrame} />

              {/* Live Profile Card Try-On */}
              <div className="relative bg-[var(--bg-base)] border-b border-white/[0.06]">
                {tryOnEffect && <ProfileEffectOverlay effectId={tryOnEffect} />}
                <div
                  className="h-24"
                  style={getBannerStyle(null, profile?.banner_color, profile?.banner_url)}
                />
                <button
                  type="button"
                  onClick={() => {
                    setPreviewItem(null)
                    setPreviewBundle(null)
                  }}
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
                      decorationId={tryOnDecoration}
                      animate
                      sizeClass="h-16 w-16"
                      textClass="text-lg"
                      borderClass="border-4 border-[var(--bg-base)]"
                    />
                  </div>
                  <p className={`text-base font-bold text-[var(--text-bright)] ${tryOnNameplateClass}`}>
                    {profile?.username || 'You'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {previewBundle ? `${previewBundle.pieceCount}-Piece Full Set Preview` : 'Live Try-On Preview'}
                  </p>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <h2 id={tryOnTitleId} className="text-lg font-bold text-[var(--text-bright)]">
                    {previewBundle ? previewBundle.name : previewItem.name}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {previewBundle ? previewBundle.description : previewItem.description}
                  </p>
                </div>

                {previewBundle && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Included in this bundle
                    </p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {tryOnItems.map((piece) => {
                        const owned = ownedSet.has(piece.id)
                        return (
                          <div
                            key={piece.id}
                            className="px-2.5 py-1.5 rounded bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between text-xs"
                          >
                            <span className="text-[var(--text-bright)] font-medium">{piece.name}</span>
                            <span className={owned ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'}>
                              {owned ? 'Owned' : `${piece.orb_price ?? piece.price} Orbs`}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {previewBundle ? (
                  (() => {
                    const { finalPrice, allOwned } = getBundlePricing(previewBundle)
                    if (allOwned) {
                      return (
                        <button
                          type="button"
                          disabled={busyId === previewBundle.id}
                          onClick={() => handleEquipBundle(previewBundle)}
                          className="w-full py-2.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          Equip Full Set
                        </button>
                      )
                    }
                    if (orbsBalance >= finalPrice) {
                      return (
                        <button
                          type="button"
                          disabled={busyId === previewBundle.id}
                          onClick={() => handlePurchaseBundle(previewBundle)}
                          className="w-full py-2.5 rounded-md bg-[var(--success)] text-white text-xs font-semibold tabular-nums inline-flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <OrbIcon className="w-4 h-4" />
                          <span>
                            {busyId === previewBundle.id
                              ? 'Purchasing Bundle...'
                              : `Buy Bundle for ${finalPrice} Orbs`}
                          </span>
                        </button>
                      )
                    }
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewBundle(null)
                          onGoToQuests?.()
                        }}
                        className="w-full py-2.5 rounded-[4px] bg-[var(--bg-base)] border border-[var(--warning)]/40 text-[var(--warning)] text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        Need {finalPrice - orbsBalance} more Orbs → Go to Quests
                      </button>
                    )
                  })()
                ) : ownedSet.has(previewItem.id) ? (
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
