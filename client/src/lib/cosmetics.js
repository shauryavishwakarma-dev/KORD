export const COSMETIC_BANNERS = [
  {
    id: 'nebula',
    kind: 'banner',
    name: 'Cosmic Nebula',
    description: 'Deep indigo & violet stardust gradient',
    price: 150,
    style: {
      background:
        'radial-gradient(circle at 20% 30%, rgba(168,85,247,0.65), transparent 55%), radial-gradient(circle at 80% 70%, rgba(56,189,248,0.5), transparent 55%), linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #0f172a 100%)',
    },
  },
  {
    id: 'sunset-blaze',
    kind: 'banner',
    name: 'Sunset Blaze',
    description: 'Warm amber-to-crimson horizon glow',
    price: 180,
    style: {
      background:
        'radial-gradient(circle at 75% 25%, rgba(251,191,36,0.55), transparent 50%), linear-gradient(135deg, #7c2d12 0%, #be123c 55%, #4c0519 100%)',
    },
  },
  {
    id: 'cyber-grid',
    kind: 'banner',
    name: 'Cyber Grid',
    description: 'Synthwave neon grid over midnight slate',
    price: 200,
    style: {
      backgroundColor: '#0f172a',
      backgroundImage:
        'linear-gradient(rgba(99,102,241,0.28) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.28) 1px, transparent 1px), radial-gradient(circle at 50% 0%, rgba(99,102,241,0.45), transparent 65%)',
      backgroundSize: '20px 20px, 20px 20px, 100% 100%',
    },
  },
  {
    id: 'aurora',
    kind: 'banner',
    name: 'Northern Aurora',
    description: 'Emerald & teal polar light ribbons',
    price: 250,
    style: {
      background:
        'radial-gradient(ellipse at 25% 20%, rgba(35,165,90,0.65), transparent 55%), radial-gradient(ellipse at 80% 80%, rgba(6,182,212,0.55), transparent 55%), linear-gradient(135deg, #042f2e 0%, #0f172a 100%)',
    },
  },
  {
    id: 'crimson-eclipse',
    kind: 'banner',
    name: 'Crimson Eclipse',
    description: 'Obsidian core with burning scarlet corona',
    price: 300,
    style: {
      background:
        'radial-gradient(circle at 50% 50%, #09090b 26%, rgba(242,63,67,0.85) 36%, rgba(153,27,27,0.35) 58%, #09090b 80%)',
    },
  },
  {
    id: 'royal-velvet',
    kind: 'banner',
    name: 'Royal Velvet',
    description: 'Gold-flecked imperial violet shimmer',
    price: 350,
    style: {
      background:
        'radial-gradient(circle at 85% 20%, rgba(240,178,50,0.55), transparent 45%), linear-gradient(135deg, #2e1065 0%, #581c87 48%, #1e1b4b 100%)',
    },
  },
]

export const COSMETIC_FRAMES = [
  {
    id: 'pulse-ring',
    kind: 'avatar_decoration',
    name: 'Pulse Ring',
    description: 'Quest reward: Live emerald voice-pulse halo',
    questId: 'first-huddle',
    price: 0,
    ringStyle: { boxShadow: '0 0 0 2.5px var(--success), 0 0 14px rgba(35,165,90,0.75)' },
  },
  {
    id: 'cyber-grid',
    kind: 'avatar_decoration',
    name: 'Cyber Grid',
    description: 'Quest reward: Crisp cyan-indigo cybernetic ring',
    questId: 'thread-explorer',
    price: 0,
    ringStyle: { boxShadow: '0 0 0 2.5px var(--text-link), 0 0 14px rgba(56,189,248,0.75)' },
  },
  {
    id: 'solar-flare',
    kind: 'avatar_decoration',
    name: 'Solar Flare',
    description: 'Quest reward: Blazing amber & crimson ring',
    questId: 'social-spark',
    price: 200,
    ringStyle: { boxShadow: '0 0 0 2.5px var(--warning), 0 0 14px rgba(242,63,67,0.65)' },
  },
  {
    id: 'neon-pulse',
    kind: 'frame',
    name: 'Blurple Pulse',
    description: 'Glowing electric indigo avatar halo',
    price: 120,
    ringStyle: { boxShadow: '0 0 0 2px var(--accent), 0 0 12px rgba(99,102,241,0.7)' },
  },
  {
    id: 'emerald-aura',
    kind: 'frame',
    name: 'Emerald Circuit',
    description: 'Vibrant cyber-green perimeter ring',
    price: 150,
    ringStyle: { boxShadow: '0 0 0 2px var(--success), 0 0 12px rgba(35,165,90,0.7)' },
  },
  {
    id: 'frost-crystal',
    kind: 'frame',
    name: 'Frost Crystal',
    description: 'Crisp glacier cyan aura',
    price: 220,
    ringStyle: { boxShadow: '0 0 0 2px var(--text-link), 0 0 14px rgba(56,189,248,0.7)' },
  },
  {
    id: 'cyber-ring',
    kind: 'frame',
    name: 'Cyber Neon',
    description: 'High-contrast magenta-violet glow',
    price: 280,
    ringStyle: { boxShadow: '0 0 0 2px #e879f9, 0 0 15px rgba(168,85,247,0.8)' },
  },
  {
    id: 'royal-crown',
    kind: 'frame',
    name: 'Gold Sovereign',
    description: 'Prestigious 24k gold rim',
    price: 350,
    ringStyle: { boxShadow: '0 0 0 2.5px var(--warning), 0 0 16px rgba(251,191,36,0.75)' },
  },
]

export const COSMETIC_BADGES = [
  {
    id: 'pioneer',
    kind: 'badge',
    name: 'Pioneer',
    description: 'Joined or built a Kord community server',
    questId: 'community-builder',
    icon: 'Compass',
    color: 'var(--accent)',
  },
  {
    id: 'decision-maker',
    kind: 'badge',
    name: 'Decision Maker',
    description: 'Created or voted in 3 community polls',
    questId: 'poll-master',
    icon: 'BarChart3',
    color: 'var(--warning)',
  },
]

export const PROFILE_EFFECTS = [
  {
    id: 'aurora-glow',
    kind: 'profile_effect',
    name: 'Aurora Glow',
    description: 'Soft northern lights shimmer over your profile card',
    questId: 'storyteller',
    overlayStyle: {
      background:
        'radial-gradient(ellipse at 15% 10%, rgba(35,165,90,0.18), transparent 55%), radial-gradient(ellipse at 85% 20%, rgba(99,102,241,0.22), transparent 55%)',
    },
  },
]

export const ALL_COSMETICS = [
  ...COSMETIC_BANNERS,
  ...COSMETIC_FRAMES,
  ...COSMETIC_BADGES,
  ...PROFILE_EFFECTS,
]

export function getBannerStyle(bannerId, fallbackColor = '#18181b', bannerUrl = null) {
  if (bannerUrl) {
    return {
      backgroundImage: `url(${bannerUrl})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  if (bannerId) {
    const found = COSMETIC_BANNERS.find((b) => b.id === bannerId)
    if (found) return found.style
  }
  return { backgroundColor: fallbackColor || '#18181b' }
}

export function getFrameMeta(frameId) {
  if (!frameId) return null
  return COSMETIC_FRAMES.find((f) => f.id === frameId) || null
}

export function getBadgeMeta(badgeId) {
  return COSMETIC_BADGES.find((b) => b.id === badgeId) || null
}

export function getProfileEffectMeta(effectId) {
  if (!effectId) return null
  return PROFILE_EFFECTS.find((e) => e.id === effectId) || null
}

export const QUEST_DEFINITIONS = [
  {
    id: 'profile_stylist',
    title: 'Express Yourself',
    description: 'Set a custom bio or status message in User Settings.',
    reward: 120,
    target: 1,
    getProgress: ({ profile }) =>
      profile?.bio?.trim() || profile?.status_text?.trim() ? 1 : 0,
  },
  {
    id: 'first_message',
    title: 'Break the Ice',
    description: 'Send your first message in any DM or server channel.',
    reward: 150,
    target: 1,
    getProgress: ({ sentCount }) => Math.min(1, sentCount || 0),
  },
  {
    id: 'social_butterfly',
    title: 'Squad Up',
    description: 'Connect with at least 1 friend on Kord.',
    reward: 150,
    target: 1,
    getProgress: ({ friendsCount }) => Math.min(1, friendsCount || 0),
  },
  {
    id: 'community_explorer',
    title: 'Server Explorer',
    description: 'Create or join a community server.',
    reward: 200,
    target: 1,
    getProgress: ({ communitiesCount }) => Math.min(1, communitiesCount || 0),
  },
  {
    id: 'story_teller',
    title: 'Share the Moment',
    description: 'Post a 24-hour story for your friends.',
    reward: 200,
    target: 1,
    getProgress: ({ ownStoriesCount }) => Math.min(1, ownStoriesCount || 0),
  },
  {
    id: 'voice_pioneer',
    title: 'Mic Check',
    description: 'Join a voice huddle or place a voice/video call.',
    reward: 250,
    target: 1,
    getProgress: ({ hasUsedVoice }) => (hasUsedVoice ? 1 : 0),
  },
  {
    id: 'chatterbox',
    title: 'Active Chatter',
    description: 'Send 5 messages across DMs or channels.',
    reward: 300,
    target: 5,
    getProgress: ({ sentCount }) => Math.min(5, sentCount || 0),
  },
]
