import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react'
import { EDITORIAL_EASE, isMotionDomAvailable } from '../lib/motionConfig.js'

const TYPE_STYLES = {
  success: 'border-l-4 border-l-success',
  error: 'border-l-4 border-l-error',
  warning: 'border-l-4 border-l-warning',
  info: 'border-l-4 border-l-info',
}

const TYPE_ICONS = {
  success: { Icon: CheckCircle2, className: 'text-success' },
  error: { Icon: AlertCircle, className: 'text-error' },
  warning: { Icon: AlertTriangle, className: 'text-warning' },
  info: { Icon: Info, className: 'text-info' },
}

export default function Toast({ toasts, onRemove }) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-20 inset-x-3 sm:left-auto sm:right-4 z-[3000] flex flex-col gap-2.5 sm:gap-3 sm:max-w-sm sm:w-full pointer-events-none"
    >
      {canMotion ? (
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const iconEntry = TYPE_ICONS[t.type] || TYPE_ICONS.info
            const Icon = iconEntry.Icon
            const role = t.type === 'error' ? 'alert' : 'status'

            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                role={role}
                className={
                  'pointer-events-auto rounded-xl border border-border bg-card shadow-card-hover px-4 py-3 text-sm text-foreground flex items-start gap-3 ' +
                  (TYPE_STYLES[t.type] || TYPE_STYLES.info)
                }
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconEntry.className}`} aria-hidden="true" />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-foreground break-words">{t.title}</div>
                  {t.message ? (
                    <div className="text-muted text-xs mt-0.5 leading-relaxed break-words">{t.message}</div>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(t.id)}
                  className="text-muted hover:text-foreground transition-colors shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-surface-hover -mr-1 -mt-0.5"
                  aria-label="Dismiss notification"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      ) : (
        toasts.map((t) => {
          const iconEntry = TYPE_ICONS[t.type] || TYPE_ICONS.info
          const Icon = iconEntry.Icon
          const role = t.type === 'error' ? 'alert' : 'status'

          return (
            <div
              key={t.id}
              role={role}
              className={
                'pointer-events-auto rounded-xl border border-border bg-card shadow-card-hover px-4 py-3 text-sm text-foreground flex items-start gap-3 ' +
                (TYPE_STYLES[t.type] || TYPE_STYLES.info)
              }
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconEntry.className}`} aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-foreground break-words">{t.title}</div>
                {t.message ? (
                  <div className="text-muted text-xs mt-0.5 leading-relaxed break-words">{t.message}</div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => onRemove(t.id)}
                className="text-muted hover:text-foreground transition-colors shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-surface-hover -mr-1 -mt-0.5"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        })
      )}
    </div>
  )
}
