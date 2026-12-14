export default function BadgeArtwork({ badgeId, color = '#6366F1', className = 'w-11 h-11' }) {
  const accent = color || '#6366F1'

  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      {/* 1. Orb Hunter: Faceted Diamond Crest */}
      {badgeId === 'badge-orb-hunter' && (
        <>
          <polygon points="16,3 27,16 16,29 5,16" fill="#13141A" stroke={accent} strokeWidth="1.5" />
          <polygon points="16,7 22,16 16,25 10,16" fill={accent} fillOpacity="0.25" />
          <polygon points="16,7 22,16 16,14 10,16" fill={accent} />
        </>
      )}

      {/* 2. Night Owl: Crescent Shield */}
      {badgeId === 'badge-night-owl' && (
        <>
          <path d="M16 3L26 7V16C26 22.5 21.5 27.2 16 29C10.5 27.2 6 22.5 6 16V7L16 3Z" fill="#13141A" stroke={accent} strokeWidth="1.5" />
          <path d="M18.8 10.2A6.2 6.2 0 1 0 21.8 20.6A5.2 5.2 0 0 1 18.8 10.2Z" fill={accent} />
          <circle cx="20.5" cy="12.5" r="1.1" fill="#E2E8F0" />
        </>
      )}

      {/* 3. Huddle Legend: Acoustic Wave Crest */}
      {badgeId === 'badge-huddle-legend' && (
        <>
          <rect x="4" y="4" width="24" height="24" rx="6" fill="#13141A" stroke={accent} strokeWidth="1.5" />
          <g stroke={accent} strokeWidth="2.2" strokeLinecap="round">
            <line x1="9.5" y1="14" x2="9.5" y2="18" />
            <line x1="13" y1="10.5" x2="13" y2="21.5" />
            <line x1="16.5" y1="8.5" x2="16.5" y2="23.5" stroke="#E2E8F0" />
            <line x1="20" y1="11.5" x2="20" y2="20.5" />
            <line x1="23.5" y1="14" x2="23.5" y2="18" />
          </g>
        </>
      )}

      {/* 4. Streak Master: Chevron Ribbon */}
      {badgeId === 'badge-streak-master' && (
        <>
          <polygon points="6,5 26,5 26,22 16,28 6,22" fill="#13141A" stroke={accent} strokeWidth="1.5" />
          <polyline points="10,13 16,18.5 22,13" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="10,8.5 16,14 22,8.5" stroke="#FEF3C7" strokeOpacity="0.85" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {/* 5. Void Walker: Eclipse Ring */}
      {badgeId === 'badge-void-walker' && (
        <>
          <circle cx="16" cy="16" r="11.5" fill="#13141A" stroke={accent} strokeWidth="1.5" />
          <ellipse cx="16" cy="16" rx="13" ry="4.5" transform="rotate(-24 16 16)" stroke={accent} strokeOpacity="0.7" strokeWidth="1.4" />
          <circle cx="16" cy="16" r="4.5" fill={accent} />
          <circle cx="14.5" cy="14.5" r="1.4" fill="#E0F2FE" />
        </>
      )}

      {/* 6. Sovereign Crown: Crown Crest */}
      {badgeId === 'badge-kord-sovereign' && (
        <>
          <polygon points="16,3 28,9 26,23 16,29 6,23 4,9" fill="#13141A" stroke={accent} strokeWidth="1.5" />
          <polygon points="9.5,20 11,11.5 16,15.5 21,11.5 22.5,20" fill={accent} />
          <rect x="9.5" y="21.5" width="13" height="2" rx="1" fill="#FEF3C7" />
        </>
      )}

      {/* Fallback emblem */}
      {![
        'badge-orb-hunter',
        'badge-night-owl',
        'badge-huddle-legend',
        'badge-streak-master',
        'badge-void-walker',
        'badge-kord-sovereign',
      ].includes(badgeId) && (
        <>
          <circle cx="16" cy="16" r="11" fill="#13141A" stroke={accent} strokeWidth="1.5" />
          <polygon points="16,8 18.8,13.6 24.5,16 18.8,18.4 16,24 13.2,18.4 7.5,16 13.2,13.6" fill={accent} />
        </>
      )}
    </svg>
  )
}
