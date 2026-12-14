import { useEffect, useRef, useState } from 'react'
import { Volume2, Video } from 'lucide-react'
import { useToast } from '../../context/ToastContext'
import { ToggleRow } from './SettingsControls'

export default function VoiceVideoSettingsTab({ draftPrefs, setDraftPrefs }) {
  const { toast } = useToast()
  const [mediaDevices, setMediaDevices] = useState([])
  const [micTesting, setMicTesting] = useState(false)
  const [micLevel, setMicLevel] = useState(0)
  const [camPreviewOn, setCamPreviewOn] = useState(false)
  const micStreamRef = useRef(null)
  const micRafRef = useRef(null)
  const camStreamRef = useRef(null)
  const camVideoRef = useRef(null)

  const stopTests = () => {
    if (micRafRef.current) cancelAnimationFrame(micRafRef.current)
    micRafRef.current = null
    micStreamRef.current?.getTracks().forEach((t) => t.stop())
    micStreamRef.current = null
    setMicTesting(false)
    setMicLevel(0)
    camStreamRef.current?.getTracks().forEach((t) => t.stop())
    camStreamRef.current = null
    setCamPreviewOn(false)
  }

  useEffect(() => {
    navigator.mediaDevices?.enumerateDevices?.().then(setMediaDevices).catch(() => {})
    return () => stopTests()
  }, [])

  const handleToggleMicTest = async () => {
    if (micTesting) {
      stopTests()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio:
          draftPrefs.inputDeviceId && draftPrefs.inputDeviceId !== 'default'
            ? { deviceId: { exact: draftPrefs.inputDeviceId } }
            : true,
      })
      micStreamRef.current = stream
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      const ctx = new AudioCtx()
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      src.connect(analyser)
      const data = new Uint8Array(analyser.frequencyBinCount)
      setMicTesting(true)
      const tick = () => {
        analyser.getByteFrequencyData(data)
        const avg = data.reduce((a, b) => a + b, 0) / data.length
        setMicLevel(Math.min(100, Math.round((avg / 128) * 100)))
        micRafRef.current = requestAnimationFrame(tick)
      }
      tick()
    } catch {
      toast.error('Microphone access denied or unavailable')
    }
  }

  const handleToggleCamPreview = async () => {
    if (camPreviewOn) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop())
      camStreamRef.current = null
      setCamPreviewOn(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video:
          draftPrefs.cameraDeviceId && draftPrefs.cameraDeviceId !== 'default'
            ? { deviceId: { exact: draftPrefs.cameraDeviceId } }
            : true,
      })
      camStreamRef.current = stream
      setCamPreviewOn(true)
      setTimeout(() => {
        if (camVideoRef.current) camVideoRef.current.srcObject = stream
      }, 50)
    } catch {
      toast.error('Camera access denied or unavailable')
    }
  }

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
        Voice &amp; Video
      </h2>
      <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { key: 'inputDeviceId', label: 'Microphone', kind: 'audioinput' },
            { key: 'outputDeviceId', label: 'Speakers', kind: 'audiooutput' },
            { key: 'cameraDeviceId', label: 'Camera', kind: 'videoinput' },
          ].map((dev) => (
            <div key={dev.key}>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                {dev.label}
              </label>
              <select
                value={draftPrefs[dev.key]}
                onChange={(e) => setDraftPrefs((p) => ({ ...p, [dev.key]: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <option value="default">System Default</option>
                {mediaDevices
                  .filter((d) => d.kind === dev.kind)
                  .map((d, i) => (
                    <option key={d.deviceId || i} value={d.deviceId}>
                      {d.label || `${dev.label} ${i + 1}`}
                    </option>
                  ))}
              </select>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-bright)] inline-flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Mic Test
            </span>
            <button
              type="button"
              onClick={handleToggleMicTest}
              className="px-3 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {micTesting ? 'Stop test' : 'Test microphone'}
            </button>
          </div>
          <div className="h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden">
            <div className="h-full bg-[var(--success)] transition-all duration-75" style={{ width: `${micLevel}%` }} />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-bright)] inline-flex items-center gap-1.5">
              <Video className="h-3.5 w-3.5" aria-hidden="true" /> Camera Preview
            </span>
            <button
              type="button"
              onClick={handleToggleCamPreview}
              className="px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-white/10 text-xs text-[var(--text-bright)] hover:border-white/20 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {camPreviewOn ? 'Stop preview' : 'Test video'}
            </button>
          </div>
          {camPreviewOn && (
            <video ref={camVideoRef} autoPlay muted playsInline className="w-full max-w-xs rounded-lg border border-white/10" />
          )}
        </div>

        <ToggleRow
          label="Echo cancellation"
          checked={draftPrefs.echoCancellation}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, echoCancellation: v }))}
        />
        <ToggleRow
          label="Noise suppression"
          checked={draftPrefs.noiseSuppression}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, noiseSuppression: v }))}
        />
      </div>
    </div>
  )
}
