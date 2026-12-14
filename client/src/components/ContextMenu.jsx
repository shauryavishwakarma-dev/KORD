import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

/**
 * Reusable Discord-style right-click context menu.
 * Renders via portal into document.body and clamps position inside the viewport.
 */
export default function ContextMenu({ isOpen, x = 0, y = 0, items = [], onClose }) {
  const menuRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose?.()
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    const handleScroll = () => onClose?.()

    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [isOpen, onClose])

  if (!isOpen || items.length === 0) return null

  const menuWidth = 196
  const estimatedHeight = items.length * 34 + 12
  const clampedLeft = Math.min(x, window.innerWidth - menuWidth - 8)
  const clampedTop = Math.min(y, window.innerHeight - estimatedHeight - 8)

  return createPortal(
    <div
      ref={menuRef}
      style={{ top: Math.max(8, clampedTop), left: Math.max(8, clampedLeft) }}
      className="fixed z-[150] w-48 bg-[#111214] border border-white/[0.06] rounded-[4px] p-1.5 shadow-xl select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((item, idx) => {
        if (item.divider) {
          return <div key={`div-${idx}`} className="my-1 h-px bg-white/[0.06]" />
        }
        const Icon = item.icon
        return (
          <button
            key={item.label || idx}
            type="button"
            disabled={item.disabled}
            onClick={() => {
              onClose?.()
              item.onClick?.()
            }}
            className={`w-full px-2 py-1.5 rounded-[3px] text-[13px] font-medium flex items-center justify-between gap-2 transition-colors ${
              item.danger
                ? 'text-[var(--danger)] hover:bg-[var(--danger-hover)] hover:text-white'
                : item.accent
                  ? 'text-[#949CF7] hover:bg-[var(--accent)] hover:text-white'
                  : 'text-[var(--text-normal)] hover:bg-[var(--accent)] hover:text-white'
            } disabled:opacity-40`}
          >
            <span className="truncate">{item.label}</span>
            {Icon && <Icon className="h-3.5 w-3.5 shrink-0 opacity-90" />}
          </button>
        )
      })}
    </div>,
    document.body
  )
}
