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
import { useToast } from './ToastContext'
import {
  createManagedPeerConnection,
  getIceServers,
  getSafeMediaStream,
  stopMediaStream,
} from '../lib/webrtc'
import { isProUser } from '../lib/pro'

const CallContext = createContext(null)

export function CallProvider({ children }) {
  const { user, profile } = useAuth()
  const { toast } = useToast()

  const [incomingCall, setIncomingCall] = useState(null) // { callId, caller, callType }
  const [activeCall, setActiveCall] = useState(null) // { callId, peer, callType, status: 'ringing'|'connected', isCaller, startedAt }
  const [localStream, setLocalStream] = useState(null)
  const [remoteStream, setRemoteStream] = useState(null)
  const [isMuted, setIsMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [callLogs, setCallLogs] = useState([])
  const [callError, setCallError] = useState('')

  const pcRef = useRef(null)
  const roomChannelRef = useRef(null)
  const localStreamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const ringTimeoutRef = useRef(null)
  const activeCallRef = useRef(null)
  const incomingCallRef = useRef(null)

  activeCallRef.current = activeCall
  incomingCallRef.current = incomingCall
  localStreamRef.current = localStream

  const fetchCallLogs = useCallback(async () => {
    if (!user?.id) return
    const { data, error } = await supabase
      .from('call_logs')
      .select(`
        id,
        caller_id,
        receiver_id,
        call_type,
        status,
        started_at,
        ended_at,
        duration_seconds,
        caller:profiles!call_logs_caller_id_fkey(id, username, email),
        receiver:profiles!call_logs_receiver_id_fkey(id, username, email)
      `)
      .or(`caller_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('started_at', { ascending: false })
      .limit(30)

    if (!error && data) {
      setCallLogs(data)
    }
  }, [user?.id])

  useEffect(() => {
    fetchCallLogs()
  }, [fetchCallLogs])

  useEffect(() => {
    if (!user?.id) return
    const ch = supabase
      .channel(`call-logs:${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'call_logs' },
        (payload) => {
          const row = payload.new || payload.old
          if (!row || row.caller_id === user.id || row.receiver_id === user.id) {
            fetchCallLogs()
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(ch)
    }
  }, [user?.id, fetchCallLogs])

  const cleanupCallResources = useCallback(() => {
    if (ringTimeoutRef.current) {
      clearTimeout(ringTimeoutRef.current)
      ringTimeoutRef.current = null
    }
    if (pcRef.current) {
      try {
        pcRef.current.close()
      } catch {
        // ignore
      }
      pcRef.current = null
    }

    if (roomChannelRef.current) {
      supabase.removeChannel(roomChannelRef.current)
      roomChannelRef.current = null
    }

    stopMediaStream(localStreamRef.current)
    stopMediaStream(screenStreamRef.current)
    screenStreamRef.current = null

    setLocalStream(null)
    setRemoteStream(null)
    setActiveCall(null)
    setIncomingCall(null)
    setIsMuted(false)
    setIsCameraOff(false)
    setIsScreenSharing(false)
    setIsMinimized(false)
  }, [])

  const sendUserSignal = useCallback(async (targetUserId, event, payload) => {
    const ch = supabase.channel(`user-calls:${targetUserId}`, {
      config: { broadcast: { self: false } },
    })
    await new Promise((resolve) => {
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') resolve()
      })
    })
    await ch.send({ type: 'broadcast', event, payload })
    supabase.removeChannel(ch)
  }, [])

  const setupRoomAndPeer = useCallback(
    async (callId, stream, isCaller) => {
      const remote = new MediaStream()
      setRemoteStream(remote)

      const roomChannel = supabase.channel(`call-room:${callId}`, {
        config: { broadcast: { self: false } },
      })
      roomChannelRef.current = roomChannel

      const iceServers = await getIceServers()

      const { pc, setRemoteDescriptionAndFlush, addIceCandidateSafe } =
        createManagedPeerConnection({
          iceServers,
          onIceCandidate: (candidate) => {
            roomChannel.send({
              type: 'broadcast',
              event: 'ice-candidate',
              payload: { from: user.id, candidate },
            })
          },
          onTrack: (event) => {
            event.streams[0]?.getTracks().forEach((track) => {
              remote.addTrack(track)
            })
            setRemoteStream(new MediaStream(remote.getTracks()))
          },
          onConnectionStateChange: async (state) => {
            if (state === 'disconnected' || state === 'failed') {
              setActiveCall((prev) =>
                prev && prev.status === 'connected' ? { ...prev, status: 'reconnecting' } : prev
              )
              if (state === 'failed' && isCaller && pcRef.current) {
                try {
                  const offer = await pcRef.current.createOffer({ iceRestart: true })
                  await pcRef.current.setLocalDescription(offer)
                  await roomChannel.send({
                    type: 'broadcast',
                    event: 'offer',
                    payload: { from: user.id, sdp: offer },
                  })
                } catch {
                  // ignore if peer closed
                }
              }
            } else if (state === 'connected') {
              setActiveCall((prev) =>
                prev && prev.status === 'reconnecting' ? { ...prev, status: 'connected' } : prev
              )
            }
          },
        })

      pcRef.current = pc

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream)
      })

      roomChannel
        .on('broadcast', { event: 'call:ready' }, async ({ payload }) => {
          if (!isCaller || payload.from === user.id || !pcRef.current) return
          if (ringTimeoutRef.current) {
            clearTimeout(ringTimeoutRef.current)
            ringTimeoutRef.current = null
          }
          setActiveCall((prev) =>
            prev ? { ...prev, status: 'connected', startedAt: Date.now() } : null
          )
          const offer = await pcRef.current.createOffer()
          await pcRef.current.setLocalDescription(offer)
          await roomChannel.send({
            type: 'broadcast',
            event: 'offer',
            payload: { from: user.id, sdp: offer },
          })
        })
        .on('broadcast', { event: 'offer' }, async ({ payload }) => {
          if (payload.from === user.id || !pcRef.current) return
          await setRemoteDescriptionAndFlush(payload.sdp)
          const answer = await pcRef.current.createAnswer()
          await pcRef.current.setLocalDescription(answer)
          await roomChannel.send({
            type: 'broadcast',
            event: 'answer',
            payload: { from: user.id, sdp: answer },
          })
        })
        .on('broadcast', { event: 'answer' }, async ({ payload }) => {
          if (payload.from === user.id || !pcRef.current) return
          await setRemoteDescriptionAndFlush(payload.sdp)
        })
        .on('broadcast', { event: 'ice-candidate' }, async ({ payload }) => {
          if (payload.from === user.id) return
          await addIceCandidateSafe(payload.candidate)
        })

      await new Promise((resolve) => {
        roomChannel.subscribe((status) => {
          if (status === 'SUBSCRIBED') resolve()
        })
      })

      return { pc, roomChannel }
    },
    [user?.id]
  )

  // Listen on user-calls:${user.id} for incoming call events
  useEffect(() => {
    if (!user?.id) return

    const ch = supabase.channel(`user-calls:${user.id}`, {
      config: { broadcast: { self: false } },
    })

    ch.on('broadcast', { event: 'call:incoming' }, ({ payload }) => {
      if (activeCallRef.current) {
        sendUserSignal(payload.caller.id, 'call:declined', {
          callId: payload.callId,
        })
        return
      }
      setIncomingCall(payload)
    })
      .on('broadcast', { event: 'call:declined' }, ({ payload }) => {
        if (activeCallRef.current?.callId === payload.callId) {
          toast.info('Call declined')
          cleanupCallResources()
        }
      })
      .on('broadcast', { event: 'call:ended' }, ({ payload }) => {
        if (
          activeCallRef.current?.callId === payload.callId ||
          incomingCallRef.current?.callId === payload.callId
        ) {
          cleanupCallResources()
        }
      })
      .subscribe()

    return () => {
      supabase.removeChannel(ch)
    }
  }, [user?.id, sendUserSignal, cleanupCallResources, toast])

  const startCall = useCallback(
    async (friend, callType = 'voice') => {
      if (!user?.id || !friend?.id || activeCallRef.current) return
      setCallError('')

      try {
        const { stream, fallbackReason } = await getSafeMediaStream(callType, { hd: isProUser(profile) })
        if (fallbackReason) toast.info(fallbackReason)
        setLocalStream(stream)

        const { data: logRow, error } = await supabase
          .from('call_logs')
          .insert({
            caller_id: user.id,
            receiver_id: friend.id,
            call_type: callType,
            status: 'ringing',
          })
          .select('id')
          .single()

        if (error) {
          stopMediaStream(stream)
          throw error
        }

        const callId = logRow.id
        setActiveCall({
          callId,
          peer: friend,
          callType,
          status: 'ringing',
          isCaller: true,
          startedAt: null,
        })

        // Subscribe to call-room:${callId} BEFORE sending call:incoming
        await setupRoomAndPeer(callId, stream, true)

        await sendUserSignal(friend.id, 'call:incoming', {
          callId,
          callType,
          caller: {
            id: user.id,
            username: profile?.username || 'Friend',
          },
        })

        // 30s missed call timeout
        ringTimeoutRef.current = setTimeout(async () => {
          if (
            activeCallRef.current?.callId === callId &&
            activeCallRef.current?.status === 'ringing'
          ) {
            await supabase
              .from('call_logs')
              .update({ status: 'missed', ended_at: new Date().toISOString() })
              .eq('id', callId)
            await sendUserSignal(friend.id, 'call:ended', { callId })
            toast.info('No answer')
            cleanupCallResources()
          }
        }, 30000)
      } catch (err) {
        console.error('startCall failed:', err)
        const msg = err?.message || 'Could not start call.'
        setCallError(msg)
        toast.error(msg)
        cleanupCallResources()
      }
    },
    [user?.id, profile?.username, setupRoomAndPeer, sendUserSignal, cleanupCallResources, toast]
  )

  const acceptCall = useCallback(async () => {
    const currentIncoming = incomingCallRef.current
    if (!currentIncoming || !user?.id) return
    const { callId, caller, callType } = currentIncoming
    setCallError('')

    try {
      // Immediately switch UI to ActiveCallModal so receiver sees instant response
      setIncomingCall(null)
      setActiveCall({
        callId,
        peer: caller,
        callType,
        status: 'connected',
        isCaller: false,
        startedAt: Date.now(),
      })

      const { stream, fallbackReason } = await getSafeMediaStream(callType, { hd: isProUser(profile) })
      if (fallbackReason) toast.info(fallbackReason)
      setLocalStream(stream)

      await supabase
        .from('call_logs')
        .update({ status: 'answered' })
        .eq('id', callId)

      const { roomChannel } = await setupRoomAndPeer(callId, stream, false)

      // Signal caller on call-room:${callId} that receiver is subscribed & ready for SDP offer
      await roomChannel.send({
        type: 'broadcast',
        event: 'call:ready',
        payload: { from: user.id, callId },
      })
    } catch (err) {
      console.error('acceptCall failed:', err)
      const msg = err?.message || 'Could not accept call.'
      setCallError(msg)
      toast.error(msg)
      cleanupCallResources()
    }
  }, [user?.id, setupRoomAndPeer, cleanupCallResources, toast])

  const declineCall = useCallback(async () => {
    const currentIncoming = incomingCallRef.current
    if (!currentIncoming) return
    const { callId, caller } = currentIncoming
    setIncomingCall(null)

    try {
      await supabase
        .from('call_logs')
        .update({ status: 'declined', ended_at: new Date().toISOString() })
        .eq('id', callId)

      await sendUserSignal(caller.id, 'call:declined', { callId })
    } catch (err) {
      console.error('declineCall failed:', err)
    }
  }, [sendUserSignal])

  const endCall = useCallback(async () => {
    const current = activeCallRef.current
    if (!current) return

    const durationSeconds = current.startedAt
      ? Math.max(0, Math.floor((Date.now() - current.startedAt) / 1000))
      : 0

    try {
      await supabase
        .from('call_logs')
        .update({
          status: current.status === 'ringing' ? 'missed' : 'ended',
          ended_at: new Date().toISOString(),
          duration_seconds: durationSeconds,
        })
        .eq('id', current.callId)

      await sendUserSignal(current.peer.id, 'call:ended', { callId: current.callId })
    } catch (err) {
      console.error('endCall error:', err)
    } finally {
      cleanupCallResources()
    }
  }, [sendUserSignal, cleanupCallResources])

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      localStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = !next
      })
      return next
    })
  }, [])

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current
    if (!stream) return
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !t.enabled
    })
    setIsCameraOff((c) => !c)
  }, [])

  const toggleScreenShare = useCallback(async () => {
    const pc = pcRef.current
    const stream = localStreamRef.current
    if (!pc || !stream) return

    if (isScreenSharing) {
      stopMediaStream(screenStreamRef.current)
      screenStreamRef.current = null
      const camTrack = stream.getVideoTracks()[0]
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video')
      if (sender && camTrack) {
        await sender.replaceTrack(camTrack)
      }
      setIsScreenSharing(false)
      return
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      })
      screenStreamRef.current = displayStream
      const screenTrack = displayStream.getVideoTracks()[0]
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video')

      if (sender) {
        await sender.replaceTrack(screenTrack)
      } else {
        pc.addTrack(screenTrack, stream)
      }

      screenTrack.onended = async () => {
        const camTrack = localStreamRef.current?.getVideoTracks()[0]
        const videoSender = pcRef.current
          ?.getSenders()
          .find((s) => s.track?.kind === 'video')
        if (videoSender && camTrack) {
          await videoSender.replaceTrack(camTrack)
        }
        stopMediaStream(screenStreamRef.current)
        screenStreamRef.current = null
        setIsScreenSharing(false)
      }

      setIsScreenSharing(true)
    } catch {
      // user cancelled screen share picker
    }
  }, [isScreenSharing])

  useEffect(() => {
    return () => cleanupCallResources()
  }, [cleanupCallResources])

  return (
    <CallContext.Provider
      value={{
        incomingCall,
        activeCall,
        localStream,
        remoteStream,
        isMuted,
        isCameraOff,
        isScreenSharing,
        isMinimized,
        setIsMinimized,
        callLogs,
        callError,
        setCallError,
        startCall,
        acceptCall,
        declineCall,
        endCall,
        toggleMute,
        toggleCamera,
        toggleScreenShare,
      }}
    >
      {children}
    </CallContext.Provider>
  )
}

export function useCall() {
  const ctx = useContext(CallContext)
  if (!ctx) throw new Error('useCall must be used within CallProvider')
  return ctx
}
