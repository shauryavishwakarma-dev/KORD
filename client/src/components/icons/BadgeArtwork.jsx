import { useId } from 'react'

export default function BadgeArtwork({ badgeId, color = '#6366F1', className = 'w-11 h-11' }) {
  const uid = useId().replace(/:/g, '')
  const accent = color || '#6366F1'

  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={`drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)] ${className}`}>
      <defs>
        <linearGradient id={`metal-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3B4254" />
          <stop offset="48%" stopColor="#1E222D" />
          <stop offset="100%" stopColor="#0E1016" />
        </linearGradient>
        <linearGradient id={`enamel-${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.95" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.48" />
        </linearGradient>
        <linearGradient id={`shine-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* 1. Orb Hunter: Faceted Diamond Medallion */}
      {badgeId === 'badge-orb-hunter' && (
        <>
          <polygon points="16,2 28,16 16,30 4,16" fill={`url(#metal-${uid})`} stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1" />
          <polygon points="16,5 24.5,16 16,27 7.5,16" fill={`url(#enamel-${uid})`} />
          <polygon points="16,5 24.5,16 16,14.5 7.5,16" fill={`url(#shine-${uid})`} />
          <polygon points="16,10 20,16 16,22 12,16" fill="#FFFFFF" fillOpacity="0.25" />
        </>
      )}

      {/* 2. Night Owl: Enamel Crescent Shield */}
      {badgeId === 'badge-night-owl' && (
        <>
          <path d="M16 2.5L26.5 6.8V16C26.5 22.8 21.8 27.6 16 29.5C10.2 27.6 5.5 22.8 5.5 16V6.8L16 2.5Z" fill={`url(#metal-${uid})`} stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1" />
          <path d="M16 4.8L24.2 8.2V15.8C24.2 21.2 20.5 25.2 16 26.8C11.5 25.2 7.8 21.2 7.8 15.8V8.2L16 4.8Z" fill="#131620" />
          <path d="M18.6 9.6A6.4 6.4 0 1 0 21.9 20.5A5.3 5.3 0 0 1 18.6 9.6Z" fill={`url(#enamel-${uid})`} />
          <circle cx="20.6" cy="12" r="1.2" fill="#F8FAFC" />
        </>
      )}

      {/* 3. Huddle Legend: Enamel Acoustic Crest */}
      {badgeId === 'badge-huddle-legend' && (
        <>
          <rect x="3" y="3" width="26" height="26" rx="7" fill={`url(#metal-${uid})`} stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1" />
          <rect x="5.5" y="5.5" width="21" height="21" rx="5" fill={accent} fillOpacity="0.2" />
          <g stroke={accent} strokeWidth="2.4" strokeLinecap="round">
            <line x1="9.5" y1="14" x2="9.5" y2="18" />
            <line x1="13" y1="10.5" x2="13" y2="21.5" />
            <line x1="16.5" y1="8.5" x2="16.5" y2="23.5" stroke="#F8FAFC" />
            <line x1="20" y1="11.5" x2="20" y2="20.5" />
            <line x1="23.5" y1="14" x2="23.5" y2="18" />
          </g>
        </>
      )}

      {/* 4. Streak Master: Metallic Chevron Ribbon */}
      {badgeId === 'badge-streak-master' && (
        <>
          <polygon points="5,4 27,4 27,22.5 16,29.5 5,22.5" fill={`url(#metal-${uid})`} stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1" />
          <polygon points="7.5,6.5 24.5,6.5 24.5,21 16,26.5 7.5,21" fill={accent} fillOpacity="0.22" />
          <polyline points="10,14 16,19.5 22,14" stroke={`url(#enamel-${uid})`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="10,9 16,14.5 22,9" stroke="#FEF3C7" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {/* 5. Void Walker: Eclipse Medallion */}
      {badgeId === 'badge-void-walker' && (
        <>
          <circle cx="16" cy="16" r="12.5" fill={`url(#metal-${uid})`} stroke="#94A3B8" strokeOpacity="0.4" strokeWidth="1" />
          <circle cx="16" cy="16" r="9" fill="#0B0D14" />
          <ellipse cx="16" cy="16" rx="13" ry="4.4" transform="rotate(-24 16 16)" stroke={accent} strokeWidth="1.6" />
          <circle cx="16" cy="16" r="4.8" fill={`url(#enamel-${uid})`} />
          <circle cx="14.5" cy="14.2" r="1.4" fill="#FFFFFF" fillOpacity="0.85" />
        </>
      )}

      {/* 6. Sovereign Crown: Hexagonal Crown Crest */}
      {badgeId === 'badge-kord-sovereign' && (
        <>
          <polygon points="16,2.5 28.5,9 26.5,23.5 16,29.5 5.5,23.5 3.5,9" fill={`url(#metal-${uid})`} stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1" />
          <polygon points="16,5 25.8,10.3 24.2,22 16,26.8 7.8,22 6.2,10.3" fill={accent} fillOpacity="0.22" />
          <polygon points="9.5,20 11,11.5 16,15.5 21,11.5 22.5,20" fill={`url(#enamel-${uid})`} />
          <rect x="9.5" y="21.5" width="13" height="2" rx="1" fill="#FEF3C7" />
        </>
      )}

      {/* Fallback Medallion */}
      {![
        'badge-orb-hunter',
        'badge-night-owl',
        'badge-huddle-legend',
        'badge-streak-master',
        'badge-void-walker',
        'badge-kord-sovereign',
      ].includes(badgeId) && (
        <>
          <circle cx="16" cy="16" r="12" fill={`url(#metal-${uid})`} stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1" />
          <polygon points="16,8 18.8,13.6 24.5,16 18.8,18.4 16,24 13.2,18.4 7.5,16 13.2,13.6" fill={`url(#enamel-${uid})`} />
        </>
      )}
    </svg>
  )
}
