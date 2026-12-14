import { useId } from 'react'

export default function QuestBannerArtwork({ questId, className = 'w-full h-full' }) {
  const uid = useId().replace(/:/g, '')

  // Moody, desaturated palettes per quest
  const renderScene = () => {
    switch (questId) {
      case 'daily-chatter':
        // Layered chat speech silhouettes + soft horizon
        return (
          <svg viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <defs>
              <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#141824" />
                <stop offset="100%" stopColor="#1E2538" />
              </linearGradient>
              <radialGradient id={`glow-${uid}`} cx="78%" cy="28%" r="55%">
                <stop offset="0%" stopColor="#6366F1" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#141824" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="400" height="180" fill={`url(#bg-${uid})`} />
            <rect width="400" height="180" fill={`url(#glow-${uid})`} />
            <g opacity="0.22" stroke="#94A3B8" strokeWidth="1">
              <line x1="0" y1="45" x2="400" y2="45" />
              <line x1="0" y1="90" x2="400" y2="90" />
              <line x1="0" y1="135" x2="400" y2="135" />
            </g>
            {/* Layered speech silhouettes */}
            <rect x="44" y="34" width="168" height="46" rx="10" fill="#2A334D" stroke="#818CF8" strokeOpacity="0.35" />
            <rect x="60" y="51" width="94" height="6" rx="3" fill="#A5B4FC" fillOpacity="0.45" />
            <rect x="60" y="63" width="60" height="5" rx="2.5" fill="#94A3B8" fillOpacity="0.3" />
            <rect x="172" y="92" width="184" height="50" rx="10" fill="#1F273B" stroke="#64748B" strokeOpacity="0.35" />
            <rect x="190" y="109" width="118" height="6" rx="3" fill="#CBD5E1" fillOpacity="0.4" />
            <rect x="190" y="121" width="76" height="5" rx="2.5" fill="#94A3B8" fillOpacity="0.28" />
          </svg>
        )

      case 'daily-huddle':
        // Soundwave bars + midnight teal atmosphere
        return (
          <svg viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <defs>
              <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0E1A1D" />
                <stop offset="100%" stopColor="#16282D" />
              </linearGradient>
              <radialGradient id={`glow-${uid}`} cx="50%" cy="55%" r="55%">
                <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#0E1A1D" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="400" height="180" fill={`url(#bg-${uid})`} />
            <rect width="400" height="180" fill={`url(#glow-${uid})`} />
            <circle cx="200" cy="90" r="68" stroke="#2DD4BF" strokeOpacity="0.16" strokeDasharray="4 6" />
            <circle cx="200" cy="90" r="46" stroke="#5EEAD4" strokeOpacity="0.2" />
            <g fill="#5EEAD4" fillOpacity="0.52">
              {[22, 38, 64, 48, 86, 56, 98, 66, 78, 42, 58, 30, 20].map((h, i) => (
                <rect key={i} x={88 + i * 18} y={90 - h / 2} width="8" height={h} rx="4" />
              ))}
            </g>
          </svg>
        )

      case 'daily-reactor':
        // Orbital rings & geometric nodes
        return (
          <svg viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <defs>
              <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1B1612" />
                <stop offset="100%" stopColor="#2A2119" />
              </linearGradient>
              <radialGradient id={`glow-${uid}`} cx="62%" cy="46%" r="52%">
                <stop offset="0%" stopColor="#D97706" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#1B1612" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="400" height="180" fill={`url(#bg-${uid})`} />
            <rect width="400" height="180" fill={`url(#glow-${uid})`} />
            <ellipse cx="210" cy="94" rx="125" ry="40" transform="rotate(-14 210 94)" stroke="#F59E0B" strokeOpacity="0.26" strokeWidth="1.25" fill="none" />
            <ellipse cx="210" cy="94" rx="84" ry="26" transform="rotate(18 210 94)" stroke="#FBBF24" strokeOpacity="0.22" strokeWidth="1.25" fill="none" />
            <circle cx="210" cy="94" r="18" fill="#D97706" fillOpacity="0.35" stroke="#FBBF24" strokeOpacity="0.55" />
            <circle cx="112" cy="70" r="6" fill="#FDE68A" fillOpacity="0.65" />
            <circle cx="308" cy="112" r="5" fill="#F59E0B" fillOpacity="0.7" />
            <circle cx="246" cy="52" r="4" fill="#FDE68A" fillOpacity="0.5" />
          </svg>
        )

      case 'daily-pollster':
        // Geometric perspective bars / slate grid
        return (
          <svg viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <defs>
              <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#13161E" />
                <stop offset="100%" stopColor="#1D2230" />
              </linearGradient>
            </defs>
            <rect width="400" height="180" fill={`url(#bg-${uid})`} />
            <path d="M0 150 L400 150 M0 120 L400 120 M0 90 L400 90" stroke="#94A3B8" strokeOpacity="0.1" />
            <rect x="66" y="42" width="268" height="22" rx="5" fill="#252C3F" />
            <rect x="66" y="42" width="184" height="22" rx="5" fill="#6366F1" fillOpacity="0.52" />
            <rect x="66" y="78" width="268" height="22" rx="5" fill="#252C3F" />
            <rect x="66" y="78" width="112" height="22" rx="5" fill="#64748B" fillOpacity="0.45" />
            <rect x="66" y="114" width="268" height="22" rx="5" fill="#252C3F" />
            <rect x="66" y="114" width="220" height="22" rx="5" fill="#818CF8" fillOpacity="0.38" />
          </svg>
        )

      case 'daily-thread':
        // Branching constellation nodes
        return (
          <svg viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <defs>
              <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#15141F" />
                <stop offset="100%" stopColor="#211F32" />
              </linearGradient>
            </defs>
            <rect width="400" height="180" fill={`url(#bg-${uid})`} />
            <path d="M84 42 L84 138 M84 74 Q84 92 126 92 L292 92 M84 114 Q84 132 126 132 L248 132" stroke="#818CF8" strokeOpacity="0.4" strokeWidth="2" fill="none" />
            <circle cx="84" cy="42" r="10" fill="#4F46E5" fillOpacity="0.65" stroke="#A5B4FC" strokeOpacity="0.7" />
            <rect x="114" y="33" width="142" height="18" rx="4" fill="#2C2A44" />
            <circle cx="136" cy="92" r="7" fill="#6366F1" fillOpacity="0.65" />
            <rect x="154" y="84" width="144" height="16" rx="4" fill="#2C2A44" />
            <circle cx="136" cy="132" r="7" fill="#64748B" fillOpacity="0.65" />
            <rect x="154" y="124" width="106" height="16" rx="4" fill="#26243A" />
          </svg>
        )

      case 'daily-story':
        // Layered horizon waves
        return (
          <svg viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <defs>
              <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#171622" />
                <stop offset="100%" stopColor="#241F31" />
              </linearGradient>
            </defs>
            <rect width="400" height="180" fill={`url(#bg-${uid})`} />
            <circle cx="304" cy="54" r="32" fill="#A78BFA" fillOpacity="0.2" />
            <path d="M0 118 Q100 84 200 112 T400 102 L400 180 L0 180 Z" fill="#2B253D" />
            <path d="M0 138 Q120 112 240 136 T400 128 L400 180 L0 180 Z" fill="#1D1A2B" />
          </svg>
        )

      case 'daily-social':
      default:
        // Constellation network & soft atmospheric lighting
        return (
          <svg viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <defs>
              <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#121820" />
                <stop offset="100%" stopColor="#1B2634" />
              </linearGradient>
              <radialGradient id={`glow-${uid}`} cx="35%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#121820" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="400" height="180" fill={`url(#bg-${uid})`} />
            <rect width="400" height="180" fill={`url(#glow-${uid})`} />
            <g stroke="#7DD3FC" strokeOpacity="0.25" strokeWidth="1.2">
              <line x1="88" y1="118" x2="168" y2="66" />
              <line x1="168" y1="66" x2="254" y2="104" />
              <line x1="254" y1="104" x2="326" y2="54" />
              <line x1="168" y1="66" x2="216" y2="132" />
              <line x1="216" y1="132" x2="254" y2="104" />
            </g>
            {[
              [88, 118, 5],
              [168, 66, 7],
              [254, 104, 6],
              [326, 54, 5],
              [216, 132, 4.5],
            ].map(([cx, cy, r], i) => (
              <circle key={i} cx={cx} cy={cy} r={r} fill="#BAE6FD" fillOpacity="0.65" />
            ))}
          </svg>
        )
    }
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#12141b]">
      {renderScene()}
      {/* Subtle film vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15"
      />
    </div>
  )
}
