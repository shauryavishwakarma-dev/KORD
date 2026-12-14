export function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-white/[0.06] last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[var(--text-bright)]">{label}</p>
        {description && <p className="text-xs text-[var(--text-muted)] mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full transition-colors duration-150 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
          checked ? 'bg-[var(--success)]' : 'bg-[var(--bg-base)] border border-white/15'
        }`}
      >
        <span
          className={`block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  )
}

export function SettingsTabSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-hidden="true">
      <div className="h-7 w-40 rounded-md bg-[var(--bg-base)]" />
      <div className="h-36 w-full rounded-lg bg-[var(--bg-base)] border border-white/[0.06]" />
      <div className="h-28 w-full rounded-lg bg-[var(--bg-base)] border border-white/[0.06]" />
    </div>
  )
}
