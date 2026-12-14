import { supabase } from './supabase'

const BASELINE_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

export const STUN_CONFIG = {
  iceServers: BASELINE_STUN_SERVERS,
  iceCandidatePoolSize: 4,
}

let cachedIceServers = null
let cacheExpiresAt = 0
let inFlightTurnPromise = null
let warnedTurnFallback = false

/**
 * Fetches ephemeral TURN credentials via the `turn-credentials` Edge Function,
 * deduplicates concurrent requests, caches until 60s before TTL expiry,
 * and falls back cleanly to Google STUN if unconfigured or unreachable.
 */
export async function getIceServers() {
  const now = Date.now()
  if (cachedIceServers && now < cacheExpiresAt) {
    return cachedIceServers
  }

  if (inFlightTurnPromise) {
    return inFlightTurnPromise
  }

  inFlightTurnPromise = (async () => {
    try {
      if (!supabase) throw new Error('Supabase client not initialized')

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('TURN credential fetch timed out')), 4000)
      )

      const { data, error } = await Promise.race([
        supabase.functions.invoke('turn-credentials'),
        timeoutPromise,
      ])

      if (error) throw error

      const dynamicServers = Array.isArray(data?.iceServers) ? data.iceServers : []
      if (dynamicServers.length === 0) {
        throw new Error('Empty iceServers returned')
      }

      const ttlSeconds = typeof data?.ttl === 'number' && data.ttl > 120 ? data.ttl : 3600
      cachedIceServers = [...BASELINE_STUN_SERVERS, ...dynamicServers]
      cacheExpiresAt = Date.now() + (ttlSeconds - 60) * 1000
      return cachedIceServers
    } catch (err) {
      if (!warnedTurnFallback) {
        warnedTurnFallback = true
        console.warn(
          '[WebRTC] Falling back to STUN-only ICE servers:',
          err?.message || 'turn-credentials unavailable'
        )
      }
      return BASELINE_STUN_SERVERS
    } finally {
      inFlightTurnPromise = null
    }
  })()

  return inFlightTurnPromise
}

export function stopMediaStream(stream) {
  if (!stream) return
  stream.getTracks().forEach((track) => {
    try {
      track.stop()
    } catch {
      // ignore already stopped tracks
    }
  })
}

/**
 * Safely acquires a MediaStream with graceful fallback when a webcam or
 * microphone is busy (e.g. two tabs on the same laptop) or unavailable.
 */
export async function getSafeMediaStream(callType = 'voice', { hd = false } = {}) {
  if (!navigator?.mediaDevices?.getUserMedia) {
    return { stream: new MediaStream(), fallbackReason: 'Media devices unavailable' }
  }

  const audioConstraint = hd
    ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true, sampleRate: 48000 }
    : true
  const videoConstraint = hd
    ? { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }
    : true

  if (callType === 'video') {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: audioConstraint,
      })
      return { stream, fallbackReason: null }
    } catch {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: audioConstraint,
        })
        return {
          stream: audioStream,
          fallbackReason: 'Camera busy, joined without camera',
        }
      } catch {
        return {
          stream: new MediaStream(),
          fallbackReason: 'Camera & mic busy, joined muted',
        }
      }
    }
  }

  try {
    const audioStream = await navigator.mediaDevices.getUserMedia({
      audio: audioConstraint,
      video: false,
    })
    return { stream: audioStream, fallbackReason: null }
  } catch {
    return {
      stream: new MediaStream(),
      fallbackReason: 'Microphone busy, joined muted',
    }
  }
}

export function createManagedPeerConnection({
  iceServers = BASELINE_STUN_SERVERS,
  onIceCandidate,
  onTrack,
  onConnectionStateChange,
} = {}) {
  const pc = new RTCPeerConnection({
    iceServers,
    iceCandidatePoolSize: 4,
  })
  const pendingCandidates = []
  let iceRestartAttempts = 0
  let iceRestartTimer = null

  const scheduleIceRestart = () => {
    if (iceRestartAttempts >= 2 || iceRestartTimer || pc.signalingState === 'closed') {
      return
    }
    iceRestartAttempts += 1
    iceRestartTimer = setTimeout(() => {
      iceRestartTimer = null
      if (pc.signalingState === 'closed') return
      try {
        pc.restartIce()
      } catch {
        // ignore if closed
      }
    }, 1500)
  }

  pc.onicecandidate = (event) => {
    if (event.candidate && onIceCandidate) {
      onIceCandidate(event.candidate)
    }
  }

  pc.ontrack = (event) => {
    if (onTrack) onTrack(event)
  }

  pc.onconnectionstatechange = () => {
    const state = pc.connectionState
    if (state === 'connected') {
      iceRestartAttempts = 0
      if (iceRestartTimer) {
        clearTimeout(iceRestartTimer)
        iceRestartTimer = null
      }
    } else if (state === 'failed' || state === 'disconnected') {
      scheduleIceRestart()
    }
    if (onConnectionStateChange) onConnectionStateChange(state)
  }

  pc.oniceconnectionstatechange = () => {
    const iceState = pc.iceConnectionState
    if (iceState === 'connected' || iceState === 'completed') {
      iceRestartAttempts = 0
      if (iceRestartTimer) {
        clearTimeout(iceRestartTimer)
        iceRestartTimer = null
      }
      if (onConnectionStateChange) onConnectionStateChange('connected')
    } else if (iceState === 'failed' || iceState === 'disconnected') {
      scheduleIceRestart()
      if (onConnectionStateChange) onConnectionStateChange(iceState)
    }
  }

  const setRemoteDescriptionAndFlush = async (desc) => {
    await pc.setRemoteDescription(new RTCSessionDescription(desc))
    while (pendingCandidates.length > 0) {
      const cand = pendingCandidates.shift()
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand))
      } catch {
        // ignore stale candidate
      }
    }
  }

  const addIceCandidateSafe = async (candidate) => {
    if (!candidate) return
    if (!pc.remoteDescription || !pc.remoteDescription.type) {
      pendingCandidates.push(candidate)
      return
    }
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate))
    } catch {
      // ignore stale candidate
    }
  }

  return {
    pc,
    setRemoteDescriptionAndFlush,
    addIceCandidateSafe,
  }
}
