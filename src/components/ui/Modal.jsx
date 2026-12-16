import { useEffect, useId, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from './Button'
import { getFocusableElements, trapFocusOnKeyDown } from '../../lib/focusTrap.js'
import { EDITORIAL_EASE, isMotionDomAvailable } from '../../lib/motionConfig.js'

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-6xl h-[92dvh]',
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeOnBackdrop = true,
  closeOnEscape = true,
  className = '',
  bodyClassName = '',
}) {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion

  useEffect(() => {
    if (!open) return undefined

    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusTimer = window.requestAnimationFrame(() => {
      const panel = panelRef.current
      if (!panel) return
      const autoFocusEl = panel.querySelector('[autofocus]')
      const focusables = getFocusableElements(panel)
      const target = autoFocusEl || focusables[0] || panel
      target?.focus?.()
    })

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && closeOnEscape) {
        e.stopPropagation()
        onCloseRef.current?.()
        return
      }
      if (e.key === 'Tab') {
        trapFocusOnKeyDown(e, panelRef.current, document.activeElement)
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.cancelAnimationFrame(focusTimer)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus()
      }
    }
  }, [open, closeOnEscape])

  if (!canMotion) {
    if (!open) return null
    return (
      <div
        className="fixed inset-0 z-[2500] flex items-end sm:items-center justify-center p-2 sm:p-4 bg-black/55 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descId : undefined}
        onMouseDown={(e) => {
          if (closeOnBackdrop && e.target === e.currentTarget) {
            onCloseRef.current?.()
          }
        }}
      >
        <div
          ref={panelRef}
          tabIndex={-1}
          className={cn(
            'w-full rounded-2xl border border-border bg-card text-card-foreground shadow-elevation-5 overflow-hidden outline-none max-h-[92dvh] sm:max-h-[90vh] flex flex-col',
            SIZE_CLASSES[size] || SIZE_CLASSES.md,
            className,
          )}
        >
          {(title || onClose) && (
            <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-6 sm:py-4 shrink-0">
              <div className="min-w-0">
                {title && (
                  <h2 id={titleId} className="text-base sm:text-lg font-medium text-foreground break-words">
                    {title}
                  </h2>
                )}
                {description && (
                  <p id={descId} className="mt-1 text-xs sm:text-sm text-muted">
                    {description}
                  </p>
                )}
              </div>
              {onClose && (
                <button
                  type="button"
                  onClick={() => onCloseRef.current?.()}
                  aria-label="Close dialog"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-hover hover:text-foreground transition-colors shrink-0 -mr-1 -mt-1"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
          <div className={cn('p-4 sm:p-6 overflow-y-auto overscroll-contain flex-1', bodyClassName)}>
            {children}
          </div>
          {footer && (
            <div className="flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 border-t border-border bg-surface/60 px-4 py-3.5 sm:px-6 sm:py-4 shrink-0">
              {footer}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
          className="fixed inset-0 z-[2500] flex items-end sm:items-center justify-center p-2 sm:p-4 bg-black/55 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? titleId : undefined}
          aria-describedby={description ? descId : undefined}
          onMouseDown={(e) => {
            if (closeOnBackdrop && e.target === e.currentTarget) {
              onCloseRef.current?.()
            }
          }}
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
            className={cn(
              'w-full rounded-2xl border border-border bg-card text-card-foreground shadow-elevation-5 overflow-hidden outline-none max-h-[92dvh] sm:max-h-[90vh] flex flex-col',
              SIZE_CLASSES[size] || SIZE_CLASSES.md,
              className,
            )}
          >
            {(title || onClose) && (
              <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-6 sm:py-4 shrink-0">
                <div className="min-w-0">
                  {title && (
                    <h2 id={titleId} className="text-base sm:text-lg font-medium text-foreground break-words">
                      {title}
                    </h2>
                  )}
                  {description && (
                    <p id={descId} className="mt-1 text-xs sm:text-sm text-muted">
                      {description}
                    </p>
                  )}
                </div>
                {onClose && (
                  <button
                    type="button"
                    onClick={() => onCloseRef.current?.()}
                    aria-label="Close dialog"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-hover hover:text-foreground transition-colors shrink-0 -mr-1 -mt-1"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            <div className={cn('p-4 sm:p-6 overflow-y-auto overscroll-contain flex-1', bodyClassName)}>
              {children}
            </div>

            {footer && (
              <div className="flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 border-t border-border bg-surface/60 px-4 py-3.5 sm:px-6 sm:py-4 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default Modal
