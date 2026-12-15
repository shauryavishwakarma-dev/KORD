import { getProfileFrameMeta } from '../lib/cosmetics'

/**
 * Renders an animated 2.5px conic-gradient border + subtle corner glints
 * around a `relative rounded-*` profile card without blocking pointer events.
 */
export default function ProfileFrameOverlay({ frameId }) {
  const frame = getProfileFrameMeta(frameId)
  if (!frame) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 rounded-[inherit] z-30"
    >
      <div className={`kord-frame-border ${frame.cssClass}`} />
      <span
        className="kord-frame-glint absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full blur-[1px]"
        style={{ backgroundColor: frame.accent, boxShadow: `0 0 10px ${frame.accent}` }}
      />
      <span
        className="kord-frame-glint absolute -bottom-1 -left-1 h-2 w-2 rounded-full blur-[1px]"
        style={{
          backgroundColor: frame.accent,
          boxShadow: `0 0 8px ${frame.accent}`,
          animationDelay: '1.4s',
        }}
      />
    </div>
  )
}
