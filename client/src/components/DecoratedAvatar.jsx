import {
  getDecorationCssClass,
  getDecorationOverlayUrl,
  getDecorationAnimClass,
} from '../lib/cosmetics'

export default function DecoratedAvatar({
  src,
  username,
  decorationId,
  animate = true,
  sizeClass = 'h-9 w-9',
  textClass = 'text-xs',
  borderClass = '',
  isOnline,
  presenceColor,
  ringBgClass = 'ring-[var(--bg-base)]',
  dotSizeClass = 'h-2.5 w-2.5',
}) {
  const decClass = getDecorationCssClass(decorationId)
  const overlayUrl = getDecorationOverlayUrl(decorationId)
  const animClass = getDecorationAnimClass(decorationId)

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${sizeClass} rounded-full bg-[var(--bg-elevated)] ${borderClass} text-[var(--text-bright)] ${textClass} font-bold uppercase ${
        !overlayUrl && decClass ? `kord-dec-ring ${decClass}` : ''
      }`}
    >
      {src ? (
        <img src={src} alt={username || 'User avatar'} className="h-full w-full rounded-full object-cover" />
      ) : (
        <span>{username?.slice(0, 2) || '?'}</span>
      )}
      {overlayUrl && (
        <img
          src={overlayUrl}
          alt=""
          aria-hidden="true"
          className={`pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[134%] h-[134%] max-w-none z-10 ${animClass} ${
            animate ? 'kord-dec-animate' : ''
          }`}
        />
      )}
      {typeof isOnline === 'boolean' && (
        <span
          className={`absolute bottom-0 right-0 z-20 ${dotSizeClass} rounded-full ring-2 ${ringBgClass} ${
            presenceColor
              ? ''
              : isOnline
                ? 'bg-[var(--success)]'
                : 'bg-[var(--text-muted)]'
          }`}
          style={presenceColor ? { backgroundColor: presenceColor } : undefined}
        />
      )}
    </div>
  )
}
