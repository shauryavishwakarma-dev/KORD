import KordLogo from './KordLogo'
import { brand } from '../config/brand'

export default function NotFoundPage({ onGoHome }) {
  return (
    <main
      id="main-content"
      className="min-h-[100dvh] w-full bg-[var(--bg-base)] text-[var(--text-normal)] flex items-center justify-center px-6 py-12"
    >
      <div className="w-full max-w-md rounded-xl bg-[var(--bg-surface)] border border-white/[0.08] p-7 space-y-6 text-center">
        <div className="flex justify-center">
          <KordLogo size={36} showWordmark />
        </div>

        {/* Custom geometric 404 illustration */}
        <div className="py-2 flex justify-center" aria-hidden="true">
          <svg viewBox="0 0 220 96" fill="none" className="w-48 h-20">
            <rect x="10" y="12" width="200" height="72" rx="8" fill="#13141A" stroke="#ffffff" strokeOpacity="0.08" />
            <path d="M26 32 H194" stroke="#ffffff" strokeOpacity="0.06" />
            <circle cx="24" cy="22" r="2.5" fill="#EF4444" fillOpacity="0.7" />
            <circle cx="34" cy="22" r="2.5" fill="#F59E0B" fillOpacity="0.7" />
            <circle cx="44" cy="22" r="2.5" fill="#22C55E" fillOpacity="0.7" />
            <text
              x="110"
              y="66"
              textAnchor="middle"
              fill="#F2F3F5"
              fontSize="30"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="4"
            >
              404
            </text>
          </svg>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
            Page not found
          </h1>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            The route you requested does not exist or has been moved.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoHome}
          className="w-full py-2.5 px-4 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface)]"
        >
          Return to {brand.name}
        </button>
      </div>
    </main>
  )
}
