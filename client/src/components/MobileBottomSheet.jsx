import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'

/**
 * Reusable Discord Mobile bottom sheet (var(--bg-surface), rounded-t-[16px], drag handle pill).
 */
export default function MobileBottomSheet({ isOpen, onClose, title, children }) {
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[140] bg-black/60 flex items-end justify-center md:hidden"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[85dvh] bg-[var(--bg-surface)] rounded-t-[16px] border-t border-white/[0.06] flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
          >
            {/* Drag handle pill */}
            <div className="pt-2.5 pb-1.5 flex justify-center shrink-0">
              <div className="w-9 h-1 rounded-full bg-[#4E5058]" />
            </div>

            {title && (
              <div className="px-4 pb-2.5 border-b border-white/[0.06] shrink-0">
                <h3 className="text-sm font-semibold text-[var(--text-bright)]">{title}</h3>
              </div>
            )}

            <div className="overflow-y-auto flex-1">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
