import { useEffect, useState } from 'react'
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react'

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
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-20 inset-x-3 sm:left-auto sm:right-4 z-[3000] flex flex-col gap-2.5 sm:gap-3 sm:max-w-sm sm:w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const iconEntry = TYPE_ICONS[t.type] || TYPE_ICONS.info
        const Icon = iconEntry.Icon
        const role = t.type === 'error' ? 'alert' : 'status'

        return (
          <div
            key={t.id}
            role={role}
            className={
              'pointer-events-auto rounded-2xl border border-border bg-card shadow-card-hover px-4 py-3 text-sm text-foreground flex items-start gap-3 transition-all duration-300 ' +
              (TYPE_STYLES[t.type] || TYPE_STYLES.info) +
              ' ' +
              (mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2')
            }
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconEntry.className}`} aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-foreground break-words">{t.title}</div>
              {t.message ? (
                <div className="text-muted text-xs mt-0.5 leading-relaxed break-words">{t.message}</div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => onRemove(t.id)}
              className="text-muted hover:text-foreground transition shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-surface-hover -mr-1 -mt-0.5"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
