export const RARITY_META = {
  common: { label: 'Common', color: 'var(--text-muted)', bg: 'rgba(125,133,156,0.14)' },
  rare: { label: 'Rare', color: 'var(--text-link)', bg: 'rgba(56,189,248,0.14)' },
  epic: { label: 'Epic', color: 'var(--accent)', bg: 'rgba(99,102,241,0.16)' },
  legendary: { label: 'Legendary', color: 'var(--warning)', bg: 'rgba(240,178,50,0.16)' },
  mythic: { label: 'Mythic', color: 'var(--danger)', bg: 'rgba(242,63,67,0.16)' },
}

import { PRO_ANIMATED_BANNERS } from './pro'

export const COSMETIC_DECORATIONS = [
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
