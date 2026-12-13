import { AnimatePresence, motion } from 'framer-motion'

export default function MotionModal({
  isOpen,
  onClose,
  children,
  maxWidth = 'max-w-md',
  align = 'center', // 'center' | 'top'
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12, ease: 'easeOut' }}
          className={`fixed inset-0 z-50 bg-black/75 flex justify-center p-4 ${
            align === 'top' ? 'items-start pt-20' : 'items-center'
          }`}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            className={`w-full ${maxWidth} bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-[4px] shadow-2xl overflow-hidden`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
