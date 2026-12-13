function buildIceServers() {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ]
  const turnUrls = import.meta.env.VITE_TURN_URLS
  if (turnUrls) {
    const urls = turnUrls
      .split(',')
      .map((u) => u.trim())
      .filter((u) => u.startsWith('turn:') || u.startsWith('turns:'))
    if (urls.length > 0) {
      const turnEntry = { urls }
      if (import.meta.env.VITE_TURN_USERNAME) {
        turnEntry.username = import.meta.env.VITE_TURN_USERNAME
      }
      if (import.meta.env.VITE_TURN_CREDENTIAL) {
        turnEntry.credential = import.meta.env.VITE_TURN_CREDENTIAL
      }
      servers.push(turnEntry)
    }
  } else if (import.meta.env.DEV) {
    console.warn(
      '[WebRTC] VITE_TURN_URLS is not set; using Google STUN fallback only. Symmetric NAT / CGNAT calls may require a TURN server.'
    )
  }
  return servers
}

export const STUN_CONFIG = {
  iceServers: buildIceServers(),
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
export async function getSafeMediaStream(callType = 'voice') {
  if (!navigator?.mediaDevices?.getUserMedia) {
    return { stream: new MediaStream(), fallbackReason: 'Media devices unavailable' }
  }

  if (callType === 'video') {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      })
      return { stream, fallbackReason: null }
    } catch {
      // Camera busy or missing — fall back to audio-only
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true,
        })
        return {
          stream: audioStream,
          fallbackReason: 'Camera busy — joined without camera',
        }
      } catch {
        return {
          stream: new MediaStream(),
          fallbackReason: 'Camera & mic busy — joined muted',
        }
      }
    }
  }

  try {
    const audioStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    })
    return { stream: audioStream, fallbackReason: null }
  } catch {
    return {
      stream: new MediaStream(),
      fallbackReason: 'Microphone busy — joined muted',
    }
  }
}

export function createManagedPeerConnection({
  onIceCandidate,
  onTrack,
  onConnectionStateChange,
} = {}) {
  const pc = new RTCPeerConnection(STUN_CONFIG)
  const pendingCandidates = []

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
    if (state === 'failed' || state === 'disconnected') {
      try {
        pc.restartIce()
      } catch {
        // ignore if closed
      }
    }
    if (onConnectionStateChange) onConnectionStateChange(state)
  }

  pc.oniceconnectionstatechange = () => {
    const iceState = pc.iceConnectionState
    if (iceState === 'failed' || iceState === 'disconnected') {
      try {
        pc.restartIce()
      } catch {
        // ignore if closed
      }
      if (onConnectionStateChange) onConnectionStateChange(iceState)
    } else if (iceState === 'connected' || iceState === 'completed') {
      if (onConnectionStateChange) onConnectionStateChange('connected')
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
