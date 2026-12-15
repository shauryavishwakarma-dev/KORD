export const RARITY_META = {
  common: { label: 'Common', color: 'var(--text-muted)', bg: 'rgba(125,133,156,0.14)' },
  rare: { label: 'Rare', color: 'var(--text-link)', bg: 'rgba(56,189,248,0.14)' },
  epic: { label: 'Epic', color: 'var(--accent)', bg: 'rgba(99,102,241,0.16)' },
  legendary: { label: 'Legendary', color: 'var(--warning)', bg: 'rgba(240,178,50,0.16)' },
  mythic: { label: 'Mythic', color: 'var(--danger)', bg: 'rgba(242,63,67,0.16)' },
}

import { PRO_ANIMATED_BANNERS } from './pro'

export const COSMETIC_DECORATIONS = [
  { id: 'fallen-wings', category: 'avatar_decoration', name: 'Fallen Wings', rarity: 'legendary', price: 900, cssClass: '', overlayUrl: '/decorations/fallen-wings.webp', animPreset: 'kord-anim-wings-float', description: 'Dark feathered wings with rising violet embers.' },
  { id: 'celestial-halo', category: 'avatar_decoration', name: 'Celestial Halo', rarity: 'legendary', price: 900, cssClass: '', overlayUrl: '/decorations/celestial-halo.webp', animPreset: 'kord-anim-halo-levitate', description: 'Floating golden halo with warm starlight flares.' },
  { id: 'noir-cat-ears', category: 'avatar_decoration', name: 'Noir Cat Ears', rarity: 'rare', price: 400, cssClass: '', overlayUrl: '/decorations/noir-cat-ears.webp', animPreset: 'kord-anim-ears-bounce', description: 'Sleek monochrome cat ears with soft pink accents.' },
  { id: 'eclipse-waltz', category: 'avatar_decoration', name: 'Eclipse Waltz', rarity: 'mythic', price: 1400, cssClass: '', overlayUrl: '/decorations/eclipse-waltz.webp', animPreset: 'kord-anim-eclipse-sway', description: 'Tilted orbital rings with crescent moon & waltz motes.' },
  { id: 'spirit-kitsune', category: 'avatar_decoration', name: 'Spirit Kitsune', rarity: 'epic', price: 700, cssClass: '', overlayUrl: '/decorations/spirit-kitsune.webp', animPreset: 'kord-anim-kitsune-pulse', description: 'Ethereal cyan fox ears with rising spirit wisps.' },
  { id: 'snow-flurries', category: 'avatar_decoration', name: 'Snow Flurries', rarity: 'rare', price: 450, cssClass: '', overlayUrl: '/decorations/snow-flurries.webp', animPreset: 'kord-anim-snow-drift', description: 'Crystalline frost ring with drifting winter snowflakes.' },
  { id: 'rose-filigree', category: 'avatar_decoration', name: 'Rose Filigree', rarity: 'epic', price: 650, cssClass: '', overlayUrl: '/decorations/rose-filigree.webp', animPreset: 'kord-anim-filigree-sheen', description: 'Gothic silver thorns framed with crimson roses.' },
  { id: 'anime-spark', category: 'avatar_decoration', name: 'Anime Spark', rarity: 'rare', price: 450, cssClass: '', overlayUrl: '/decorations/anime-spark.webp', animPreset: 'kord-anim-spark-jolt', description: 'Energetic crimson manga sparks and kinetic lightning.' },
  { id: 'dec-pulse-ring', category: 'avatar_decoration', name: 'Pulse Ring', rarity: 'common', price: 150, cssClass: 'kord-dec-pulse-ring' },
  { id: 'dec-frost-crown', category: 'avatar_decoration', name: 'Frost Crown', rarity: 'common', price: 200, cssClass: 'kord-dec-frost-crown' },
  { id: 'dec-sakura-drift', category: 'avatar_decoration', name: 'Sakura Drift', rarity: 'rare', price: 300, cssClass: 'kord-dec-sakura-drift' },
  { id: 'dec-matrix-glitch', category: 'avatar_decoration', name: 'Matrix Glitch', rarity: 'rare', price: 350, cssClass: 'kord-dec-matrix-glitch' },
  { id: 'dec-lightning-arc', category: 'avatar_decoration', name: 'Lightning Arc', rarity: 'epic', price: 500, cssClass: 'kord-dec-lightning-arc' },
  { id: 'dec-solar-flare', category: 'avatar_decoration', name: 'Solar Flare', rarity: 'epic', price: 550, cssClass: 'kord-dec-solar-flare' },
  { id: 'dec-cyber-grid', category: 'avatar_decoration', name: 'Cyber Grid', rarity: 'epic', price: 600, cssClass: 'kord-dec-cyber-grid' },
  { id: 'dec-prismatic-halo', category: 'avatar_decoration', name: 'Prismatic Halo', rarity: 'legendary', price: 850, cssClass: 'kord-dec-prismatic-halo' },
  { id: 'dec-golden-sovereign', category: 'avatar_decoration', name: 'Golden Sovereign', rarity: 'legendary', price: 950, cssClass: 'kord-dec-golden-sovereign' },
  { id: 'dec-void-rift', category: 'avatar_decoration', name: 'Void Rift', rarity: 'mythic', price: 1400, cssClass: 'kord-dec-void-rift' },
]

export const PROFILE_FRAMES = [
  { id: 'frame-violet-rift', category: 'profile_frame', name: 'Violet Rift Frame', rarity: 'epic', price: 600, cssClass: 'kord-frame-violet-rift', accent: '#a855f7', description: 'Rotating dark-violet plasma edge beam around your profile card.' },
  { id: 'frame-celestial-arch', category: 'profile_frame', name: 'Celestial Arch Frame', rarity: 'legendary', price: 850, cssClass: 'kord-frame-celestial-arch', accent: '#fbbf24', description: 'Animated golden halo sheen with luminous corner glints.' },
  { id: 'frame-eclipse-frost', category: 'profile_frame', name: 'Eclipse Frost Frame', rarity: 'rare', price: 450, cssClass: 'kord-frame-eclipse-frost', accent: '#38bdf8', description: 'Icy cyan crystalline light sweep along your profile border.' },
  { id: 'frame-noir-rose', category: 'profile_frame', name: 'Noir Rose Frame', rarity: 'epic', price: 600, cssClass: 'kord-frame-noir-rose', accent: '#e4e4e7', description: 'Monochrome silver gothic shimmer border with crimson accents.' },
  { id: 'frame-kitsune-flame', category: 'profile_frame', name: 'Kitsune Flame Frame', rarity: 'legendary', price: 800, cssClass: 'kord-frame-kitsune-flame', accent: '#22d3ee', description: 'Flowing cyan-indigo spirit fire running around your card.' },
  { id: 'frame-obsidian-sovereign', category: 'profile_frame', name: 'Obsidian Sovereign Frame', rarity: 'mythic', price: 1200, cssClass: 'kord-frame-obsidian-sovereign', accent: '#f59e0b', description: 'Liquid-gold and onyx filigree border for top collectors.' },
]

export const SHOP_BUNDLES = [
  {
    id: 'bundle-fallen-eclipse',
    name: '3pc Fallen Eclipse Bundle',
    description: 'Fallen Wings decoration, Violet Rift Frame, and Plasma Storm effect.',
    pieceCount: 3,
    itemIds: ['fallen-wings', 'frame-violet-rift', 'fx-plasma-storm'],
    originalOrbs: 3000,
    bundleOrbs: 2400,
    discountPercent: 20,
    bannerAccent: '#7c3aed',
  },
  {
    id: 'bundle-winter-frost',
    name: '3pc Winter Frost Bundle',
    description: 'Snow Flurries decoration, Eclipse Frost Frame, and Aurora Glow effect.',
    pieceCount: 3,
    itemIds: ['snow-flurries', 'frame-eclipse-frost', 'fx-aurora-glow'],
    originalOrbs: 1250,
    bundleOrbs: 1000,
    discountPercent: 20,
    bannerAccent: '#0284c7',
  },
  {
    id: 'bundle-noir-gothic',
    name: '3pc Noir Gothic Bundle',
    description: 'Rose Filigree decoration, Noir Rose Frame, and Starfield Warp effect.',
    pieceCount: 3,
    itemIds: ['rose-filigree', 'frame-noir-rose', 'fx-starfield-warp'],
    originalOrbs: 1650,
    bundleOrbs: 1320,
    discountPercent: 20,
    bannerAccent: '#9f1239',
  },
  {
    id: 'bundle-celestial-sovereign',
    name: '4pc Celestial Sovereign Bundle',
    description: 'Celestial Halo decoration, Celestial Arch Frame, Holo Shimmer effect, and Royal Gold nameplate.',
    pieceCount: 4,
    itemIds: ['celestial-halo', 'frame-celestial-arch', 'fx-holo-shimmer', 'np-royal-gold'],
    originalOrbs: 3550,
    bundleOrbs: 2660,
    discountPercent: 25,
    bannerAccent: '#d97706',
  },
]

export const PROFILE_EFFECTS = [
  { id: 'fx-aurora-glow', category: 'profile_effect', name: 'Aurora Glow', rarity: 'rare', price: 350, cssClass: 'kord-fx-aurora-glow' },
  { id: 'fx-starfield-warp', category: 'profile_effect', name: 'Starfield Warp', rarity: 'rare', price: 400, cssClass: 'kord-fx-starfield-warp' },
  { id: 'fx-sakura-petals', category: 'profile_effect', name: 'Sakura Petals', rarity: 'epic', price: 550, cssClass: 'kord-fx-sakura-petals' },
  { id: 'fx-ember-rise', category: 'profile_effect', name: 'Ember Rise', rarity: 'epic', price: 600, cssClass: 'kord-fx-ember-rise' },
  { id: 'fx-cyber-rain', category: 'profile_effect', name: 'Cyber Rain', rarity: 'epic', price: 650, cssClass: 'kord-fx-cyber-rain' },
  { id: 'fx-matrix-cascade', category: 'profile_effect', name: 'Matrix Cascade', rarity: 'legendary', price: 900, cssClass: 'kord-fx-matrix-cascade' },
  { id: 'fx-holo-shimmer', category: 'profile_effect', name: 'Holo Shimmer', rarity: 'legendary', price: 1000, cssClass: 'kord-fx-holo-shimmer' },
  { id: 'fx-plasma-storm', category: 'profile_effect', name: 'Plasma Storm', rarity: 'mythic', price: 1500, cssClass: 'kord-fx-plasma-storm' },
]

export const COSMETIC_NAMEPLATES = [
  { id: 'np-neon-horizon', category: 'nameplate', name: 'Neon Horizon', rarity: 'rare', price: 300, cssClass: 'kord-np-neon-horizon' },
  { id: 'np-sunset-blaze', category: 'nameplate', name: 'Sunset Blaze', rarity: 'rare', price: 300, cssClass: 'kord-np-sunset-blaze' },
  { id: 'np-emerald-pulse', category: 'nameplate', name: 'Emerald Pulse', rarity: 'epic', price: 500, cssClass: 'kord-np-emerald-pulse' },
  { id: 'np-royal-gold', category: 'nameplate', name: 'Royal Gold', rarity: 'legendary', price: 800, cssClass: 'kord-np-royal-gold' },
]

export const COSMETIC_BADGES = [
  { id: 'badge-orb-hunter', category: 'badge', name: 'Orb Hunter', rarity: 'common', price: 150, icon: 'Award', color: 'var(--warning)', description: 'Earned from your first Orb milestones.' },
  { id: 'badge-night-owl', category: 'badge', name: 'Night Owl', rarity: 'common', price: 200, icon: 'Moon', color: 'var(--text-link)', description: 'For late-night builders and voice regulars.' },
  { id: 'badge-huddle-legend', category: 'badge', name: 'Huddle Legend', rarity: 'rare', price: 350, icon: 'Headphones', color: 'var(--success)', description: 'Awarded to frequent voice & video hosts.' },
  { id: 'badge-streak-master', category: 'badge', name: 'Streak Master', rarity: 'epic', price: 500, icon: 'Flame', color: 'var(--warning)', description: 'Unlocked by keeping a daily quest streak.' },
  { id: 'badge-void-walker', category: 'badge', name: 'Void Walker', rarity: 'legendary', price: 750, icon: 'Orbit', color: 'var(--accent)', description: 'Rare obsidian crest for top collectors.' },
  { id: 'badge-kord-sovereign', category: 'badge', name: 'Kord Sovereign', rarity: 'mythic', price: 1200, icon: 'Crown', color: 'var(--danger)', description: 'Highest-tier profile crest on the platform.' },
]

export const ALL_SHOP_CATALOG = [
  ...COSMETIC_DECORATIONS,
  ...PROFILE_EFFECTS,
  ...PROFILE_FRAMES,
  ...COSMETIC_NAMEPLATES,
  ...COSMETIC_BADGES,
]

// Backwards-compatible aliases for legacy imports
export const COSMETIC_FRAMES = COSMETIC_DECORATIONS
export const COSMETIC_BANNERS = []
export const QUEST_DEFINITIONS = []

export function getDecorationCssClass(id) {
  if (!id) return ''
  return COSMETIC_DECORATIONS.find((d) => d.id === id)?.cssClass || ''
}

export function getDecorationOverlayUrl(id) {
  if (!id) return null
  return COSMETIC_DECORATIONS.find((d) => d.id === id)?.overlayUrl || null
}

export function getDecorationAnimClass(id) {
  if (!id) return ''
  return COSMETIC_DECORATIONS.find((d) => d.id === id)?.animPreset || ''
}

export function getProfileFrameMeta(id) {
  if (!id) return null
  return PROFILE_FRAMES.find((f) => f.id === id) || null
}

export function getEffectCssClass(id) {
  if (!id) return ''
  return PROFILE_EFFECTS.find((e) => e.id === id)?.cssClass || ''
}

export function getNameplateCssClass(id) {
  if (!id) return ''
  return COSMETIC_NAMEPLATES.find((n) => n.id === id)?.cssClass || ''
}

export function getBadgeMeta(id) {
  return COSMETIC_BADGES.find((b) => b.id === id) || null
}

export function getBannerStyle(bannerId, fallbackColor = '#18181b', bannerUrl = null) {
  if (bannerUrl) {
    return {
      backgroundImage: `url(${bannerUrl})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  const proBanner = PRO_ANIMATED_BANNERS.find((b) => b.id === bannerId)
  if (proBanner) {
    return {
      backgroundImage: proBanner.gradient,
      backgroundSize: '240% 240%',
      animation: 'kordBannerShift 9s ease infinite',
    }
  }
  return { backgroundColor: fallbackColor || '#18181b' }
}

// Keep for SettingsOverlay compatibility
export function getFrameMeta(id) {
  const found = COSMETIC_DECORATIONS.find((d) => d.id === id)
  return found ? { ...found, ringStyle: undefined } : null
}

export function getProfileEffectMeta(id) {
  return PROFILE_EFFECTS.find((e) => e.id === id) || null
}
