import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from './AuthContext'
import { setSoundEnabled, setSoundPreset } from '../lib/notifications'

const STORAGE_KEY = 'kord_preferences_v1'

export const DEFAULT_PREFERENCES = {
  // Appearance
  messageDisplay: 'cozy', // 'cozy' | 'compact'
  fontSize: 14, // 12 - 20
  messageGroupSpacing: 'normal', // 'compact' | 'normal' | 'spacious'
  // Accessibility
  reducedMotion: false,
  highContrastFocus: false,
  underlineLinks: false,
  saturation: 100, // 50 - 100
  // Privacy & Safety
  allowServerDms: true,
  friendRequestScope: 'everyone', // 'everyone' | 'fof' | 'server'
  readReceipts: true,
  typingIndicators: true,
  // Voice & Video
  inputDeviceId: 'default',
  outputDeviceId: 'default',
  cameraDeviceId: 'default',
  inputMode: 'vad', // 'vad' | 'ptt'
  echoCancellation: true,
  noiseSuppression: true,
  // Text & Chat
  linkPreviews: true,
  inlineMedia: true,
  largeEmojis: true,
  enterToSend: true,
  // Notifications
  desktopNotifications: true,
  soundEffects: true,
  notificationSound: 'discord',
  muteDms: false,
  mentionsOnly: false,
  // Keybinds
  keybinds: {
    quickSwitcher: 'Ctrl+K',
    settings: 'Ctrl+,',
    toggleMute: 'Ctrl+Shift+M',
    toggleDeafen: 'Ctrl+Shift+D',
  },
  // Language, Time, Streamer & Advanced
  language: 'en-US',
  timeFormat: 'auto', // 'auto' | '12h' | '24h'
  streamerMode: false,
  developerMode: false,
  applicationTestMode: false,
  // Data & Privacy / Messaging Permissions
  profilePrivacyScope: 'friends_servers', // 'friends_servers' | 'friends'
  e2eeVerification: true,
  contentFilter: 'non_friends', // 'all' | 'non_friends' | 'none'
  // Appearance & Chat Box extras
  appIcon: 'default',
  colorThemeAccent: '',
  splitViewThreads: true,
  emojiAutocomplete: true,
  autoConvertEmoticons: true,
  sendMessageButton: true,
  showEmojiReactions: true,
  showUserAvatars: true,
  spoilerMode: 'on_click',
  searchScope: 'selected',
  // Accessibility extras
  ttsRate: 1,
  showImageDescriptions: true,
  // System
  minimizeToTray: true,
  hardwareAcceleration: true,
  // Games & Activity Privacy
  shareActivity: true,
  shareStatusActivity: true,
  allowActivityJoining: true,
  currentActivity: '',
  registeredGames: [],
}

function readCachedPreferences() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_PREFERENCES
    const parsed = JSON.parse(raw)
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      keybinds: {
        ...DEFAULT_PREFERENCES.keybinds,
        ...(parsed?.keybinds || {}),
      },
    }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

const PreferencesContext = createContext(null)

export function PreferencesProvider({ children }) {
  const { profile, updateProfile } = useAuth()
  const [preferences, setPreferences] = useState(readCachedPreferences)

  // Hydrate from Supabase profile.preferences when logged in
  useEffect(() => {
    if (!profile?.preferences || typeof profile.preferences !== 'object') return
    const merged = {
      ...DEFAULT_PREFERENCES,
      ...profile.preferences,
      keybinds: {
        ...DEFAULT_PREFERENCES.keybinds,
        ...(profile.preferences?.keybinds || {}),
      },
    }
    setPreferences(merged)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged))
    } catch {
      // ignore storage quota errors
    }
  }, [profile?.id, profile?.preferences])

  // Apply global CSS attributes & variables
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--chat-font-size', `${preferences.fontSize}px`)
    if (preferences.colorThemeAccent) {
      root.style.setProperty('--accent', preferences.colorThemeAccent)
    } else {
      root.style.removeProperty('--accent')
    }
    root.style.filter = preferences.saturation < 100 ? `saturate(${preferences.saturation}%)` : ''
    root.classList.toggle('kord-underline-links', Boolean(preferences.underlineLinks))
    root.classList.toggle('kord-high-contrast-focus', Boolean(preferences.highContrastFocus))
    root.classList.toggle('kord-reduced-motion', Boolean(preferences.reducedMotion))
    setSoundEnabled(preferences.soundEffects && !preferences.streamerMode)
    setSoundPreset(preferences.notificationSound || 'discord')
  }, [
    preferences.fontSize,
    preferences.colorThemeAccent,
    preferences.saturation,
    preferences.underlineLinks,
    preferences.highContrastFocus,
    preferences.reducedMotion,
    preferences.soundEffects,
    preferences.streamerMode,
    preferences.notificationSound,
  ])

  const savePreferences = useCallback(
    async (nextPrefs) => {
      const merged = {
        ...DEFAULT_PREFERENCES,
        ...nextPrefs,
        keybinds: {
          ...DEFAULT_PREFERENCES.keybinds,
          ...(nextPrefs?.keybinds || {}),
        },
      }
      setPreferences(merged)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged))
      } catch {
        // ignore
      }
      if (profile?.id) {
        await updateProfile({ preferences: merged })
      }
      return merged
    },
    [profile?.id, updateProfile]
  )

  const value = useMemo(
    () => ({
      preferences,
      savePreferences,
    }),
    [preferences, savePreferences]
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext)
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider')
  }
  return ctx
}
