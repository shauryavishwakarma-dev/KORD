import { useMemo } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { brand } from '../config/brand'

const KORD_TIPS = [
  'Press Ctrl+K anywhere to search messages, people, and channels.',
  'Pull the lamp string on the login screen to reveal your password.',
  'Paste screenshots directly into any chat with Ctrl+V.',
  'Type /poll in any channel to launch a live vote.',
]

export default function SplashScreen({ isVisible }) {
  const tip = useMemo(
    () => KORD_TIPS[Math.floor(Math.random() * KORD_TIPS.length)],
    []
  )

  return (
    <AnimatePresence>
      {isVisible && (
        <m.div
          key="kord-splash"
          initial={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.06 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed inset-0 z-[200] bg-[var(--bg-base)] flex flex-col items-center justify-center p-6 select-none"
        >
          {/* Breathing Blurple Radial Glow */}
          <div className="relative flex items-center justify-center mb-8">
            <m.div
              animate={{ scale: [0.92, 1.12, 0.92], opacity: [0.35, 0.6, 0.35] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute w-44 h-44 rounded-full bg-[var(--accent)]/30 blur-3xl pointer-events-none"
            />

            {/* Bouncy Tilt-and-Float Brand Logo */}
            <m.div
              animate={{
                y: [0, -8, 0],
                rotate: [0, -10, 10, -6, 0],
                scale: [1, 1.06, 0.96, 1],
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="relative h-[76px] w-[76px] rounded-2xl overflow-hidden border border-white/15 shadow-[0_16px_48px_rgba(88,101,242,0.35)] bg-[var(--accent)]"
            >
              <img
                src={brand.logoUrl}
                alt={brand.name}
                className="h-full w-full object-cover"
                draggable={false}
              />
            </m.div>
          </div>

          {/* Sleek Animated Blurple-to-White Loading Bar */}
          <div className="w-40 h-1 rounded-full bg-white/[0.08] overflow-hidden mb-7">
            <m.div
              animate={{ x: ['-100%', '160%'] }}
              transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
              className="w-1/2 h-full rounded-full bg-gradient-to-r from-[var(--accent)] via-white to-[var(--accent)]"
            />
          </div>

          {/* DID YOU KNOW Rotating Tip */}
          <div className="max-w-sm text-center space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
              Did You Know
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed">{tip}</p>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
