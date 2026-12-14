export default function OrbIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <radialGradient id="kord-orb-core" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="32%" stopColor="#818CF8" />
          <stop offset="72%" stopColor="#4338CA" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </radialGradient>
        <linearGradient id="kord-orb-facet" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.08" />
        </linearGradient>
      </defs>

      {/* Outer bevel */}
      <circle cx="12" cy="12" r="9.5" fill="url(#kord-orb-core)" stroke="#A5B4FC" strokeOpacity="0.45" strokeWidth="1" />

      {/* Faceted crystal geometry */}
      <polygon points="12,3.5 18.2,8.4 15.8,16.5 8.2,16.5 5.8,8.4" fill="url(#kord-orb-facet)" />
      <polygon points="12,3.5 15.6,9.5 12,12 8.4,9.5" fill="#FFFFFF" fillOpacity="0.38" />
      <polygon points="12,12 18.2,8.4 15.8,16.5" fill="#38BDF8" fillOpacity="0.22" />
      <polygon points="12,12 8.2,16.5 5.8,8.4" fill="#1E1B4B" fillOpacity="0.32" />
      <polygon points="8.2,16.5 15.8,16.5 12,20.4" fill="#312E81" fillOpacity="0.45" />

      {/* Specular glint */}
      <ellipse cx="9.4" cy="7.3" rx="2.1" ry="1.15" transform="rotate(-24 9.4 7.3)" fill="#FFFFFF" fillOpacity="0.82" />
    </svg>
  )
}
