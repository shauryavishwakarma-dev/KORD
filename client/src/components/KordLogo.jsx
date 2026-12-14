import { brand } from '../config/brand'

export default function KordLogo({
  size = 40,
  showWordmark = false,
  className = '',
}) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        style={{ width: size, height: size }}
        className="rounded-xl overflow-hidden shrink-0 shadow-sm border border-white/10 bg-[var(--accent)]"
      >
        <img
          src={brand.logoUrl}
          alt={brand.name}
          className="h-full w-full object-cover"
          draggable={false}
        />
      </div>
      {showWordmark && (
        <span className="text-lg font-bold tracking-tight text-white">{brand.name}</span>
      )}
    </div>
  )
}
