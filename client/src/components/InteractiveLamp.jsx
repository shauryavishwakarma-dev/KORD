import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AnimatePresence,
  animate,
  m,
  useMotionValue,
  useTransform,
} from 'framer-motion'

let lampAudioCtx = null

function playLampClick() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    if (!lampAudioCtx) lampAudioCtx = new Ctx()
    if (lampAudioCtx.state === 'suspended') {
      lampAudioCtx.resume().catch(() => {})
    }

    const now = lampAudioCtx.currentTime
    const osc = lampAudioCtx.createOscillator()
    const gain = lampAudioCtx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(1650, now)
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.035)

    gain.gain.setValueAtTime(0.14, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042)

    osc.connect(gain)
    gain.connect(lampAudioCtx.destination)
    osc.start(now)
    osc.stop(now + 0.045)
  } catch {
    // ignore audio failures
  }
}

// Coordinate system: 280x132 SVG with overflow-visible
// Lampshade bottom rim: left=(84,78), right=(196,78)
// Pull-string anchored cleanly on the right edge of the shade: (192,78)
const ANCHOR_X = 192
const ANCHOR_Y = 78
const REST_END_X = 192
const REST_END_Y = 132

const clamp = (val, min, max) => Math.max(min, Math.min(max, val))

export default function InteractiveLamp({ isOn, onToggle }) {
  const [hasInteracted, setHasInteracted] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const dragRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    target: null,
  })

  const pullX = useMotionValue(0)
  const pullY = useMotionValue(0)

  const cordPath = useTransform([pullX, pullY], ([x, y]) => {
    const endX = REST_END_X + clamp(x, -18, 18)
    const endY = REST_END_Y + clamp(y, 0, 72)
    const ctrlX = ANCHOR_X + x * 0.42
    const ctrlY = (ANCHOR_Y + endY) / 2 + Math.abs(x) * 0.12
    return `M ${ANCHOR_X} ${ANCHOR_Y} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`
  })

  const shadeRotate = useTransform(pullY, [0, 72], [0, 2.5])
  const shadeY = useTransform(pullY, [0, 72], [0, 2.5])

  const triggerToggle = useCallback(() => {
    setHasInteracted(true)
    playLampClick()
    onToggle?.()
  }, [onToggle])

  const springBack = useCallback(() => {
    animate(pullX, 0, { type: 'spring', stiffness: 480, damping: 18 })
    animate(pullY, 0, { type: 'spring', stiffness: 480, damping: 18 })
  }, [pullX, pullY])

  const finishDrag = useCallback(
    (shouldToggle) => {
      const state = dragRef.current
      if (!state.active) return

      if (state.target && state.pointerId !== null) {
        try {
          if (state.target.hasPointerCapture?.(state.pointerId)) {
            state.target.releasePointerCapture(state.pointerId)
          }
        } catch {
          // ignore if capture already lost
        }
      }

      dragRef.current = {
        active: false,
        pointerId: null,
        startX: 0,
        startY: 0,
        target: null,
      }
      setIsDragging(false)
      springBack()

      if (shouldToggle) {
        triggerToggle()
      }
    },
    [springBack, triggerToggle]
  )

  useEffect(() => {
    const forceCancel = () => {
      if (dragRef.current.active) {
        finishDrag(false)
      }
    }
    window.addEventListener('pointerup', forceCancel)
    window.addEventListener('pointercancel', forceCancel)
    window.addEventListener('mouseup', forceCancel)
    window.addEventListener('blur', forceCancel)
    return () => {
      window.removeEventListener('pointerup', forceCancel)
      window.removeEventListener('pointercancel', forceCancel)
      window.removeEventListener('mouseup', forceCancel)
      window.removeEventListener('blur', forceCancel)
    }
  }, [finishDrag])

  const handlePointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      target: e.currentTarget,
    }
    setIsDragging(true)

    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore if browser refuses capture
    }
  }

  const handlePointerMove = (e) => {
    const state = dragRef.current
    if (!state.active) return
    if (state.pointerId !== null && e.pointerId !== state.pointerId) return

    // Hard safety guard: never let the bead stick when left-click isn't held
    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
      finishDrag(false)
      return
    }

    const dx = clamp(e.clientX - state.startX, -18, 18)
    const dy = clamp(e.clientY - state.startY, 0, 72)
    pullX.set(dx)
    pullY.set(dy)
  }

  const handlePointerUp = (e) => {
    const state = dragRef.current
    if (!state.active) return
    e.stopPropagation()

    const rawDx = e.clientX - state.startX
    const rawDy = e.clientY - state.startY
    const clampedY = clamp(rawDy, 0, 72)
    const isQuickTap = Math.hypot(rawDx, rawDy) < 6
    const shouldToggle = clampedY >= 36 || isQuickTap

    finishDrag(shouldToggle)
  }

  return (
    <div className="relative flex flex-col items-center select-none touch-none z-20 mb-4 overflow-visible">
      <div className="relative w-[280px] h-[144px] overflow-visible select-none touch-none">
        <svg
          viewBox="0 0 280 132"
          className="w-[280px] h-[132px] overflow-visible pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="topShadeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#27272a" />
              <stop offset="100%" stopColor="#101014" />
            </linearGradient>
            <radialGradient id="topBulbGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#fff7e6" />
              <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="conicalBeamGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff7e6" stopOpacity="0.24" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <filter id="beamSoftBlur" x="-30%" y="-10%" width="160%" height="140%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>

          {/* Conical Light Beam aligned EXACTLY to lampshade rim (84,78) -> (196,78) */}
          <AnimatePresence>
            {isOn && (
              <m.polygon
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                points="84,78 196,78 390,460 -110,460"
                fill="url(#conicalBeamGrad)"
                filter="url(#beamSoftBlur)"
              />
            )}
          </AnimatePresence>

          {/* Ceiling Cord */}
          <line
            x1="140"
            y1="-40"
            x2="140"
            y2="28"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="2"
          />

          {/* Pendant Lampshade + Bulb */}
          <m.g
            style={{
              rotate: shadeRotate,
              y: shadeY,
              transformOrigin: '140px 28px',
            }}
          >
            {/* Socket cap */}
            <rect
              x="130"
              y="26"
              width="20"
              height="10"
              rx="3"
              fill="#1f1f24"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1"
            />

            {/* Bulb inside shade */}
            <circle
              cx="140"
              cy="75"
              r={isOn ? 14 : 6}
              fill={isOn ? 'url(#topBulbGlow)' : '#27272a'}
              opacity={isOn ? 0.95 : 0.7}
            />

            {/* Trapezoid Shade */}
            <path
              d="M 122 36 L 158 36 L 196 78 L 84 78 Z"
              fill="url(#topShadeGrad)"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />

            {/* Inner Shade Rim */}
            <ellipse
              cx="140"
              cy="78"
              rx="56"
              ry="4"
              fill={isOn ? '#fff7e6' : '#0c0c0f'}
              fillOpacity={isOn ? 0.4 : 0.95}
            />
          </m.g>

          {/* Dynamic Quadratic Bézier Pull-Cord on Right Edge */}
          <m.path
            d={cordPath}
            fill="none"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>

        {/* Draggable / Clickable Metallic Pull-Bead (Pointer Events + Capture) */}
        <m.button
          type="button"
          style={{
            x: pullX,
            y: pullY,
            left: '180px',
            top: '120px',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => finishDrag(false)}
          onLostPointerCapture={() => finishDrag(false)}
          onDragStart={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              triggerToggle()
            }
          }}
          whileHover={isDragging ? undefined : { scale: 1.15 }}
          aria-label={isOn ? 'Pull string to hide password' : 'Pull string to show password'}
          title={isOn ? 'Pull or click to turn lamp off' : 'Pull or click to reveal password'}
          className={`absolute h-6 w-6 rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] z-20 select-none touch-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <span
            className={`h-3.5 w-3.5 rounded-full border transition-all pointer-events-none ${
              isOn
                ? 'bg-gradient-to-b from-white to-amber-100 border-white shadow-[0_0_12px_rgba(255,247,230,0.85)]'
                : 'bg-gradient-to-b from-zinc-300 to-zinc-600 border-white/30 shadow-md'
            }`}
          />
        </m.button>

        {/* Minimal "Pull string" hint cleanly beside the bead */}
        <AnimatePresence>
          {!isOn && !hasInteracted && (
            <m.div
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 0.85, x: 0 }}
              exit={{ opacity: 0, x: 4 }}
              transition={{ duration: 0.25 }}
              style={{ left: '208px', top: '122px' }}
              className="absolute flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-[var(--text-muted)] pointer-events-none select-none"
            >
              <m.span
                animate={{ y: [0, 3, 0] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              >
                ↓
              </m.span>
              <span>Pull string</span>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
