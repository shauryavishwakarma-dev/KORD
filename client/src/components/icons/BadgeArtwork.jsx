export default function BadgeArtwork({ badgeId, color = '#818CF8', className = 'w-11 h-11' }) {
  const accent = color || '#818CF8'
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      {/* Hexagonal crest base */}
      <polygon
        points="24,4 41,13.5 41,34.5 24,44 7,34.5 7,13.5"
        fill="#13141A"
        stroke={accent}
        strokeOpacity="0.65"
        strokeWidth="1.5"
      />
      <polygon
        points="24,8.5 37,15.8 37,32.2 24,39.5 11,32.2 11,15.8"
        fill={accent}
        fillOpacity="0.14"
      />
      {/* Variant emblem by badgeId */}
      {badgeId === 'badge-pioneer' && (
        <>
          <polygon points="24,13 31,26 24,23 17,26" fill={accent} />
          <polygon points="24,23 28,34 24,31 20,34" fill="#E2E8F0" fillOpacity="0.85" />
        </>
      )}
      {badgeId === 'badge-night-owl' && (
        <>
          <path d="M28.5 14.5a9.5 9.5 0 1 0 5 16.5 8 8 0 0 1-5-16.5Z" fill={accent} />
          <circle cx="31" cy="19" r="1.5" fill="#E2E8F0" />
        </>
      )}
      {badgeId === 'badge-soundwave' && (
        <g stroke={accent} strokeWidth="2.4" strokeLinecap="round">
          <line x1="16" y1="22" x2="16" y2="26" />
          <line x1="20" y1="17" x2="20" y2="31" />
          <line x1="24" y1="14" x2="24" y2="34" stroke="#E2E8F0" />
          <line x1="28" y1="18" x2="28" y2="30" />
          <line x1="32" y1="21" x2="32" y2="27" />
        </g>
      )}
      {badgeId === 'badge-streak-lord' && (
        <>
          <path d="M24 13c4 4.5 7 8 7 12.2a7 7 0 1 1-14 0c0-3 1.7-5.7 3.8-8.2.4 2.4 1.8 3.6 3.2 4.3-1-2.7-.6-5.5 0-8.3Z" fill={accent} />
          <circle cx="24" cy="27.5" r="2.5" fill="#FEF3C7" />
        </>
      )}
      {badgeId === 'badge-orb-collector' && (
        <>
          <polygon points="24,13 33,22 24,35 15,22" fill={accent} fillOpacity="0.9" />
          <polygon points="24,13 29,22 24,25 19,22" fill="#E0F2FE" fillOpacity="0.8" />
        </>
      )}
      {badgeId === 'badge-founder-crest' && (
        <>
          <polygon points="15,29 17,17 24,22 31,17 33,29" fill={accent} />
          <rect x="15" y="31" width="18" height="2.5" rx="1.25" fill="#FEF3C7" />
        </>
      )}
      {!['badge-pioneer', 'badge-night-owl', 'badge-soundwave', 'badge-streak-lord', 'badge-orb-collector', 'badge-founder-crest'].includes(badgeId) && (
        <polygon points="24,14 27.5,21.5 35,24 27.5,26.5 24,34 20.5,26.5 13,24 20.5,21.5" fill={accent} />
      )}
    </svg>
  )
}
