export default function ProBadge({ className = '' }) {
  return (
    <span
      title="Pro Supporter"
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--accent)]/15 border border-[var(--accent)]/40 text-[var(--accent)] text-[10px] font-semibold uppercase tracking-wide shrink-0 ${className}`}
    >
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="w-2.5 h-2.5">
        <path d="M8 1.5L13.5 3.8V8.2C13.5 11.4 11.1 13.7 8 14.7C4.9 13.7 2.5 11.4 2.5 8.2V3.8L8 1.5Z" fill="currentColor" />
      </svg>
      <span>PRO</span>
    </span>
  )
}
