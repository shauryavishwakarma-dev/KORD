export function isProUser(profile) {
  if (!profile) return false
  return profile.plan_tier === 'pro' || profile.plan_tier === 'enterprise'
}

export function getMaxUploadMb(profile) {
  return isProUser(profile) ? 100 : 25
}

export function getMaxUploadBytes(profile) {
  return getMaxUploadMb(profile) * 1024 * 1024
}

export const PRO_ANIMATED_BANNERS = [
  {
    id: 'pro-aurora',
    name: 'Aurora Drift',
    gradient: 'linear-gradient(120deg, #1e1b4b, #312e81, #0f766e, #1e1b4b)',
  },
  {
    id: 'pro-ember',
    name: 'Smoked Ember',
    gradient: 'linear-gradient(120deg, #1c1917, #7c2d12, #451a03, #1c1917)',
  },
  {
    id: 'pro-cyber',
    name: 'Midnight Grid',
    gradient: 'linear-gradient(120deg, #090d16, #1d4ed8, #0f172a, #090d16)',
  },
]
