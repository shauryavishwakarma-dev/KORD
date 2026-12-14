const SOUND_KEY = 'kord_sound_enabled'
const SOUND_PRESET_KEY = 'kord_sound_preset'
const LEGACY_SOUND_KEY = 'whatschat_sound_enabled'

export const NOTIFICATION_SOUNDS = [
  { id: 'discord', label: 'Discord Chime' },
  { id: 'ping', label: 'Crystal Ping' },
  { id: 'bell', label: 'Soft Bell' },
  { id: 'pop', label: 'Minimal Pop' },
]

export function isSoundEnabled() {
  try {
    const val = localStorage.getItem(SOUND_KEY) ?? localStorage.getItem(LEGACY_SOUND_KEY)
    return val === null ? true : val === 'true'
  } catch {
    return true
  }
}

export function setSoundEnabled(enabled) {
  try {
    localStorage.setItem(SOUND_KEY, String(Boolean(enabled)))
  } catch {
    // ignore storage errors
  }
}

export function getSoundPreset() {
  try {
    return localStorage.getItem(SOUND_PRESET_KEY) || 'discord'
  } catch {
    return 'discord'
  }
}

export function setSoundPreset(preset) {
  try {
    localStorage.setItem(SOUND_PRESET_KEY, preset || 'discord')
  } catch {
    // ignore
  }
}

let audioCtx = null

function playToneSequence(notes) {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return
  if (!audioCtx) audioCtx = new Ctx()
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }

  const now = audioCtx.currentTime
  for (const n of notes) {
    const start = now + (n.delay || 0)
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.type = n.type || 'sine'
    osc.frequency.setValueAtTime(n.freq, start)
    if (n.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(n.endFreq, start + n.dur)
    }
    gain.gain.setValueAtTime(0.001, start)
    gain.gain.exponentialRampToValueAtTime(n.vol || 0.09, start + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + n.dur)
    osc.connect(gain)
    gain.connect(audioCtx.destination)
    osc.start(start)
    osc.stop(start + n.dur + 0.02)
  }
}

export function previewNotificationSound(preset = 'discord') {
  try {
    if (preset === 'ping') {
      playToneSequence([{ freq: 1046, dur: 0.16, type: 'sine', vol: 0.08 }])
    } else if (preset === 'bell') {
      playToneSequence([
        { freq: 659, dur: 0.14, type: 'triangle', vol: 0.09 },
        { freq: 987, dur: 0.22, delay: 0.07, type: 'sine', vol: 0.07 },
      ])
    } else if (preset === 'pop') {
      playToneSequence([{ freq: 520, endFreq: 780, dur: 0.12, type: 'sine', vol: 0.08 }])
    } else {
      // Discord-style crisp 2-note chime
      playToneSequence([
        { freq: 587.33, dur: 0.09, type: 'triangle', vol: 0.1 },
        { freq: 880, dur: 0.16, delay: 0.075, type: 'sine', vol: 0.09 },
      ])
    }
  } catch {
    // ignore audio context failures
  }
}

export function playNotificationPop() {
  if (!isSoundEnabled()) return
  previewNotificationSound(getSoundPreset())
}

export function showBrowserNotification(title, body) {
  if (typeof document === 'undefined' || !document.hidden) return
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  try {
    new Notification(title, { body })
  } catch {
    // ignore
  }
}
