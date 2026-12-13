import { useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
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

export default function InteractiveLamp({ isOn, onToggle }) {
  const [hasInteracted, setHasInteracted] = useState(false)
  const didDragRef = useRef(false)

  const pullX = useMotionValue(0)
  const pullY = useMotionValue(0)

  const cordPath = useTransform([pullX, pullY], ([x, y]) => {
    const endX = REST_END_X + x
    const endY = REST_END_Y + Math.max(-8, y)
    const ctrlX = ANCHOR_X + x * 0.42
    const ctrlY = (ANCHOR_Y + endY) / 2 + Math.abs(x) * 0.12
    return `M ${ANCHOR_X} ${ANCHOR_Y} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`
  })

  const shadeRotate = useTransform(pullY, [0, 56], [0, 2])
  const shadeY = useTransform(pullY, [0, 56], [0, 2])

  const triggerToggle = () => {
    setHasInteracted(true)
    playLampClick()
    onToggle?.()
  }

  return (
    <div className="relative flex flex-col items-center select-none z-20 -mb-2 overflow-visible">
      <div className="relative w-[280px] h-[132px] overflow-visible">
        <svg
          viewBox="0 0 280 132"
          className="w-full h-full overflow-visible pointer-events-none"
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
              <motion.polygon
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
          <motion.g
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

            {/* Glowing Bulb */}
            <circle
              cx="140"
              cy="76"
              r={isOn ? 20 : 10}
              fill={isOn ? 'url(#topBulbGlow)' : '#27272a'}
              opacity={isOn ? 0.95 : 0.7}
            />

            {/* Tapered Lampshade (bottom rim: x=84..196, y=78) */}
            <path
              d="M 118 36 L 162 36 L 196 78 L 84 78 Z"
              fill="url(#topShadeGrad)"
              stroke={isOn ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.14)'}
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
          </motion.g>

          {/* Dynamic Quadratic Bézier Pull-Cord on Right Edge */}
          <motion.path
            d={cordPath}
            fill="none"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>

        {/* Draggable / Clickable Metallic Pull-Bead */}
        <motion.button
          type="button"
          drag
          dragConstraints={{ top: 0, bottom: 56, left: -16, right: 24 }}
          dragElastic={0.18}
          dragSnapToOrigin
          style={{
            x: pullX,
            y: pullY,
            left: '182px',
            top: '122px',
          }}
          transition={{ type: 'spring', stiffness: 480, damping: 16 }}
          onDragStart={() => {
            didDragRef.current = false
          }}
          onDrag={(_e, info) => {
            if (Math.hypot(info.offset.x, info.offset.y) > 4) {
              didDragRef.current = true
            }
          }}
          onDragEnd={(_e, info) => {
            if (info.offset.y >= 30 || Math.hypot(info.offset.x, info.offset.y) >= 30) {
              triggerToggle()
            }
            setTimeout(() => {
              didDragRef.current = false
            }, 50)
          }}
          onClick={() => {
            if (!didDragRef.current) {
              triggerToggle()
            }
          }}
          whileHover={{ scale: 1.15 }}
          whileTap={{ scale: 0.92 }}
          aria-label={isOn ? 'Pull string to hide password' : 'Pull string to show password'}
          title={isOn ? 'Pull or click to turn lamp off' : 'Pull or click to reveal password'}
          className="absolute h-6 w-6 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing focus:outline-none z-20 touch-none"
        >
          <span
            className={`h-3.5 w-3.5 rounded-full border transition-all ${
              isOn
                ? 'bg-gradient-to-b from-white to-amber-100 border-white shadow-[0_0_12px_rgba(255,247,230,0.85)]'
                : 'bg-gradient-to-b from-zinc-300 to-zinc-600 border-white/30 shadow-md'
            }`}
          />
        </motion.button>

        {/* Minimal "Pull string" hint beside the bead */}
        <AnimatePresence>
          {!isOn && !hasInteracted && (
            <motion.div
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 0.8, x: 0 }}
              exit={{ opacity: 0, x: 4 }}
              transition={{ duration: 0.25 }}
              style={{ left: '208px', top: '123px' }}
              className="absolute flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-zinc-400 pointer-events-none"
            >
              <motion.span
                animate={{ y: [0, 3, 0] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              >
                ↓
              </motion.span>
              <span>Pull string</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
