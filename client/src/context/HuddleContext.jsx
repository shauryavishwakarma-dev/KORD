import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { createManagedPeerConnection, getIceServers, stopMediaStream } from '../lib/webrtc'
import { isProUser } from '../lib/pro'

const HuddleContext = createContext(null)

export function HuddleProvider({ children }) {
  const { user, profile } = useAuth()

  const [activeHuddlesByConvId, setActiveHuddlesByConvId] = useState({})
  const [currentHuddle, setCurrentHuddle] = useState(null) // { conversation }
  const [participants, setParticipants] = useState([]) // [{ user_id, username, is_muted, is_screen_sharing }]
  const [remoteStreams, setRemoteStreams] = useState({}) // peerId -> MediaStream
  const [isMuted, setIsMuted] = useState(false)
  const [isDeafened, setIsDeafened] = useState(false)
  const [isScreenSharing, setIsScreenSharing] = useState(false)

  const channelRef = useRef(null)
  const peersRef = useRef({}) // peerId -> { pc, setRemoteDescriptionAndFlush, addIceCandidateSafe }
  const localStreamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const participantsRef = useRef([])
  const currentHuddleRef = useRef(null)
  const iceServersRef = useRef(undefined)

  participantsRef.current = participants
  currentHuddleRef.current = currentHuddle

  const fetchActiveHuddles = useCallback(async () => {
    if (!user?.id) return
    const { data, error } = await supabase
      .from('huddles')
      .select('id, conversation_id, started_by, is_active, created_at')
      .eq('is_active', true)

    if (!error && data) {
      const map = {}
      for (const h of data) map[h.conversation_id] = h
      setActiveHuddlesByConvId(map)
    }
  }, [user?.id])

  useEffect(() => {
    fetchActiveHuddles()
  }, [fetchActiveHuddles])

  useEffect(() => {
    if (!user?.id) return
    const ch = supabase
      .channel(`huddles-watch:${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'huddles' },
        () => fetchActiveHuddles()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(ch)
    }
  }, [user?.id, fetchActiveHuddles])

  const closePeer = useCallback((peerId) => {
    const entry = peersRef.current[peerId]
    if (entry?.pc) {
      try {
        entry.pc.close()
      } catch {
        // ignore
      }
    }
    delete peersRef.current[peerId]
    setRemoteStreams((prev) => {
      const next = { ...prev }
      delete next[peerId]
      return next
    })
  }, [])

  const createMeshPeer = useCallback(
    (peerId) => {
      if (peersRef.current[peerId]) return peersRef.current[peerId]

      const remote = new MediaStream()
      const managed = createManagedPeerConnection({
        iceServers: iceServersRef.current,
        onIceCandidate: (candidate) => {
          channelRef.current?.send({
            type: 'broadcast',
            event: 'huddle:ice',
            payload: { from: user.id, to: peerId, candidate },
          })
        },
        onTrack: (event) => {
          event.streams[0]?.getTracks().forEach((track) => {
            remote.addTrack(track)
          })
          setRemoteStreams((prev) => ({
            ...prev,
            [peerId]: new MediaStream(remote.getTracks()),
          }))
        },
      })

      localStreamRef.current?.getTracks().forEach((track) => {
        managed.pc.addTrack(track, localStreamRef.current)
      })
      screenStreamRef.current?.getTracks().forEach((track) => {
        managed.pc.addTrack(track, screenStreamRef.current)
      })

      peersRef.current[peerId] = managed
      return managed
    },
    [user?.id]
  )

  const leaveHuddle = useCallback(async () => {
    const active = currentHuddleRef.current
    const remainingCount = participantsRef.current.filter(
      (p) => p.user_id !== user?.id
    ).length

    Object.keys(peersRef.current).forEach(closePeer)
    stopMediaStream(localStreamRef.current)
    stopMediaStream(screenStreamRef.current)
    localStreamRef.current = null
    screenStreamRef.current = null

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current)
      channelRef.current = null
    }

    setCurrentHuddle(null)
    setParticipants([])
    setRemoteStreams({})
    setIsMuted(false)
    setIsDeafened(false)
    setIsScreenSharing(false)

    if (active?.conversation?.id && remainingCount === 0) {
      await supabase
        .from('huddles')
        .update({ is_active: false })
        .eq('conversation_id', active.conversation.id)
    }
  }, [user?.id, closePeer])

  const joinHuddle = useCallback(
    async (conversation) => {
      if (!user?.id || !conversation?.id) return
      if (currentHuddleRef.current?.conversation?.id === conversation.id) return

      if (currentHuddleRef.current) {
        await leaveHuddle()
      }

      const hdAudio = isProUser(profile)
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: hdAudio
          ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true, sampleRate: 48000 }
          : true,
      })
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !isMuted
      })
      localStreamRef.current = stream
      iceServersRef.current = await getIceServers()

      await supabase.from('huddles').upsert(
        {
          conversation_id: conversation.id,
          started_by: user.id,
          is_active: true,
        },
        { onConflict: 'conversation_id' }
      )

      const channel = supabase.channel(`huddle:${conversation.id}`, {
        config: { presence: { key: user.id } },
      })
      channelRef.current = channel

      channel
        .on('presence', { event: 'sync' }, async () => {
          const state = channel.presenceState()
          const list = Object.values(state)
            .flat()
            .filter(Boolean)
          setParticipants(list)

          const activeIds = new Set(list.map((p) => p.user_id))
          Object.keys(peersRef.current).forEach((pid) => {
            if (!activeIds.has(pid)) closePeer(pid)
          })

          // Deterministic mesh initiator: user.id < peerId sends offer
          for (const p of list) {
            if (p.user_id === user.id) continue
            if (!peersRef.current[p.user_id] && user.id < p.user_id) {
              const managed = createMeshPeer(p.user_id)
              const offer = await managed.pc.createOffer()
              await managed.pc.setLocalDescription(offer)
              channel.send({
                type: 'broadcast',
                event: 'huddle:offer',
                payload: { from: user.id, to: p.user_id, sdp: offer },
              })
            }
          }
        })
        .on('broadcast', { event: 'huddle:offer' }, async ({ payload }) => {
          if (payload.to !== user.id) return
          const managed = createMeshPeer(payload.from)
          await managed.setRemoteDescriptionAndFlush(payload.sdp)
          const answer = await managed.pc.createAnswer()
          await managed.pc.setLocalDescription(answer)
          channel.send({
            type: 'broadcast',
            event: 'huddle:answer',
            payload: { from: user.id, to: payload.from, sdp: answer },
          })
        })
        .on('broadcast', { event: 'huddle:answer' }, async ({ payload }) => {
          if (payload.to !== user.id) return
          const managed = peersRef.current[payload.from]
          if (managed) await managed.setRemoteDescriptionAndFlush(payload.sdp)
        })
        .on('broadcast', { event: 'huddle:ice' }, async ({ payload }) => {
          if (payload.to !== user.id) return
          const managed = peersRef.current[payload.from]
          if (managed) await managed.addIceCandidateSafe(payload.candidate)
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.track({
              user_id: user.id,
              username: profile?.username || 'Member',
              avatar: profile?.avatar || null,
              is_muted: isMuted,
              is_deafened: isDeafened,
              is_screen_sharing: false,
            })
          }
        })

      setCurrentHuddle({ conversation })
    },
    [user?.id, profile?.username, profile?.avatar, isMuted, isDeafened, leaveHuddle, closePeer, createMeshPeer]
  )

  const toggleHuddleMute = useCallback(async () => {
    const nextMuted = !isMuted
    setIsMuted(nextMuted)
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted
      })
    }
    if (channelRef.current) {
      await channelRef.current.track({
        user_id: user?.id,
        username: profile?.username || 'Member',
        avatar: profile?.avatar || null,
        is_muted: nextMuted,
        is_deafened: isDeafened,
        is_screen_sharing: isScreenSharing,
      })
    }
  }, [isMuted, isDeafened, isScreenSharing, user?.id, profile?.username, profile?.avatar])

  const toggleHuddleDeafen = useCallback(async () => {
    const nextDeafened = !isDeafened
    setIsDeafened(nextDeafened)
    await channelRef.current?.track({
      user_id: user?.id,
      username: profile?.username || 'Member',
      avatar: profile?.avatar || null,
      is_muted: isMuted,
      is_deafened: nextDeafened,
      is_screen_sharing: isScreenSharing,
    })
  }, [isDeafened, isMuted, isScreenSharing, user?.id, profile?.username, profile?.avatar])

  const toggleHuddleScreenShare = useCallback(async () => {
    if (!currentHuddleRef.current) return

    if (isScreenSharing) {
      stopMediaStream(screenStreamRef.current)
      screenStreamRef.current = null
      setIsScreenSharing(false)
      await channelRef.current?.track({
        user_id: user?.id,
        username: profile?.username || 'Member',
        is_muted: isMuted,
        is_screen_sharing: false,
      })
      return
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      })
      screenStreamRef.current = displayStream
      const screenTrack = displayStream.getVideoTracks()[0]

      for (const [peerId, managed] of Object.entries(peersRef.current)) {
        managed.pc.addTrack(screenTrack, displayStream)
        const offer = await managed.pc.createOffer()
        await managed.pc.setLocalDescription(offer)
        channelRef.current?.send({
          type: 'broadcast',
          event: 'huddle:offer',
          payload: { from: user.id, to: peerId, sdp: offer },
        })
      }

      screenTrack.onended = async () => {
        stopMediaStream(screenStreamRef.current)
        screenStreamRef.current = null
        setIsScreenSharing(false)
        await channelRef.current?.track({
          user_id: user?.id,
          username: profile?.username || 'Member',
          is_muted: isMuted,
          is_screen_sharing: false,
        })
      }

      setIsScreenSharing(true)
      await channelRef.current?.track({
        user_id: user?.id,
        username: profile?.username || 'Member',
        is_muted: isMuted,
        is_screen_sharing: true,
      })
    } catch {
      // user cancelled
    }
  }, [isScreenSharing, isMuted, user?.id, profile?.username])

  useEffect(() => {
    return () => {
      Object.keys(peersRef.current).forEach(closePeer)
      stopMediaStream(localStreamRef.current)
      stopMediaStream(screenStreamRef.current)
      if (channelRef.current) supabase.removeChannel(channelRef.current)
    }
  }, [closePeer])

  return (
    <HuddleContext.Provider
      value={{
        activeHuddlesByConvId,
        currentHuddle,
        participants,
        remoteStreams,
        isMuted,
        isDeafened,
        isScreenSharing,
        joinHuddle,
        leaveHuddle,
        toggleHuddleMute,
        toggleHuddleDeafen,
        toggleHuddleScreenShare,
      }}
    >
      {children}
    </HuddleContext.Provider>
  )
}

export function useHuddle() {
  const ctx = useContext(HuddleContext)
  if (!ctx) throw new Error('useHuddle must be used within HuddleProvider')
  return ctx
}
