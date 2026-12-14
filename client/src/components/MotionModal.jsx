import { useEffect, useId, useRef } from 'react'
import { AnimatePresence, m } from 'framer-motion'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

export default function MotionModal({
  isOpen,
  onClose,
  children,
  maxWidth = 'max-w-md',
  align = 'center', // 'center' | 'top'
  ariaLabel = 'Dialog',
}) {
  const titleId = useId()
  const dialogRef = useRef(null)
  const previousFocusRef = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!isOpen) return

    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const dialogEl = dialogRef.current
    if (dialogEl) {
      const heading = dialogEl.querySelector('h1, h2, h3')
      if (heading && !heading.id) {
        heading.id = titleId
      }
      const focusables = dialogEl.querySelectorAll(FOCUSABLE_SELECTOR)
      if (focusables.length > 0 && !dialogEl.contains(document.activeElement)) {
        focusables[0].focus({ preventScroll: true })
      } else if (!dialogEl.contains(document.activeElement)) {
        dialogEl.focus({ preventScroll: true })
      }
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current?.()
        return
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR))
          .filter((el) => el.offsetParent !== null || el === document.activeElement)
        if (focusables.length === 0) {
          e.preventDefault()
          dialogRef.current.focus()
          return
        }
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault()
            last.focus()
          }
        } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = prevOverflow
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus({ preventScroll: true })
      }
    }
  }, [isOpen, titleId])

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12, ease: 'easeOut' }}
          className={`fixed inset-0 z-50 bg-black/75 flex justify-center p-4 ${
            align === 'top' ? 'items-start pt-20' : 'items-center'
          }`}
          onClick={onClose}
        >
          <m.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-label={ariaLabel}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            className={`w-full ${maxWidth} bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-[4px] shadow-2xl overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
