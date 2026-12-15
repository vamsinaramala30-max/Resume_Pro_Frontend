import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react'
import { Button, cn } from './Button'

export function PageSkeleton({ cards = 4, rows = 2 }) {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-label="Loading content">
      <div className="h-32 rounded-2xl border border-border bg-card" />
      {cards > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: cards }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl border border-border bg-card" />
          ))}
        </div>
      )}
      {rows > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="h-56 rounded-2xl border border-border bg-card" />
          ))}
        </div>
      )}
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  className = '',
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center shadow-card',
        className,
      )}
    >
      {Icon && (
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary-text">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}
      <h2 className="text-lg font-bold text-foreground">{title}</h2>
      {description && (
        <p className="mx-auto mt-2 max-w-md text-sm text-muted leading-relaxed">{description}</p>
      )}
      {(action || secondaryAction) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  )
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'Unable to load this section right now.',
  onRetry,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-2xl border border-error/30 bg-error/10 p-6 sm:p-8 text-center space-y-3',
        className,
      )}
    >
      <AlertCircle className="mx-auto h-8 w-8 text-error" aria-hidden="true" />
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      <p className="mx-auto max-w-md text-sm text-muted">{message}</p>
      {onRetry && (
        <div className="pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="mr-2 h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}
    </div>
  )
}

export function SuccessBanner({ title, message, action, className = '' }) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-success/30 bg-success/10 px-4 py-3.5 text-sm',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
        <div>
          {title && <p className="font-semibold text-foreground">{title}</p>}
          {message && <p className="text-xs sm:text-sm text-muted">{message}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
