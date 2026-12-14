import { getDecorationCssClass } from '../lib/cosmetics'

export default function DecoratedAvatar({
  src,
  username,
  decorationId,
  sizeClass = 'h-9 w-9',
  textClass = 'text-xs',
  borderClass = '',
  isOnline,
  presenceColor,
  ringBgClass = 'ring-[var(--bg-base)]',
  dotSizeClass = 'h-2.5 w-2.5',
}) {
  const decClass = getDecorationCssClass(decorationId)

  return (
    <div
      className={`relative ${sizeClass} rounded-full bg-[var(--bg-elevated)] ${borderClass} text-[var(--text-bright)] ${textClass} font-bold uppercase flex items-center justify-center shrink-0 ${
        decClass ? `kord-dec-ring ${decClass}` : ''
      }`}
    >
      {src ? (
        <img src={src} alt={username || 'User avatar'} className="h-full w-full rounded-full object-cover" />
      ) : (
        <span>{username?.slice(0, 2) || '?'}</span>
      )}
      {typeof isOnline === 'boolean' && (
        <span
          className={`absolute bottom-0 right-0 z-10 ${dotSizeClass} rounded-full ring-2 ${ringBgClass} ${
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
