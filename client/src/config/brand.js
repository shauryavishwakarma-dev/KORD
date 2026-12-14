/**
 * 5-Minute White-Label Configuration
 * Edit this single file to rebrand the entire platform, rename the virtual currency,
 * and toggle major product modules on or off.
 */

export const brand = {
  name: 'Kord',
  tagline: 'DMs, servers, and live calls in one workspace.',
  description:
    'Real-time chat, community servers, threaded channels, polls, and WebRTC voice/video calls.',
  domain: 'kord-chat.vercel.app',
  supportEmail: 'support@kord.app',
  logoUrl: '/logo.png',
  ogImageUrl: 'https://kord-chat.vercel.app/og-image.png',
  accentColor: '#5865f2',
  defaultTheme: 'discord',
}

export const currency = {
  name: 'Orbs',
  singular: 'Orb',
  symbol: 'ORB',
}

export const features = {
  enableQuests: true,
  enableShop: true,
  enableStories: true,
  enableVoiceHuddles: true,
  enablePolls: true,
  enableBilling: true,
  enableTauriDownloads: true,
  enableDemoMode: true,
}

export const legal = {
  termsUrl: '#terms',
  privacyUrl: '#privacy',
  companyName: 'Kord Labs',
}
