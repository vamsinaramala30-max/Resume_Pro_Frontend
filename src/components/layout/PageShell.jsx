import { Link, useLocation } from 'react-router-dom'
import { cn } from '../ui/Button.jsx'

export function PageShell({ children, className = '', maxWidth = 'max-w-7xl' }) {
  return (
    <div className={cn('w-full min-h-[75vh] py-4 sm:py-6 px-4 sm:px-6 lg:px-8', className)}>
      <div className={cn('mx-auto space-y-6', maxWidth)}>{children}</div>
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  primaryAction,
  secondaryActions,
  className = '',
}) {
  return (
    <header
      className={cn(
        'flex flex-col gap-4 border-b border-border/80 pb-5 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="space-y-1.5 min-w-0">
        {eyebrow && (
          <p className="font-mono text-xs text-primary-text tracking-wide">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-[clamp(1.65rem,3.4vw,2.35rem)] font-normal tracking-tight text-foreground leading-[1.12]">
          {title}
        </h1>
        {description && (
          <p className="text-sm sm:text-base text-muted max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>

      {(primaryAction || secondaryActions) && (
        <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 shrink-0">
          {secondaryActions}
          {primaryAction}
        </div>
      )}
    </header>
  )
}

export function SectionTabs({ items = [], ariaLabel = 'Section navigation', className = '' }) {
  const location = useLocation()

  if (!items.length) return null

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        'flex flex-nowrap overflow-x-auto no-scrollbar max-w-full sm:flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-card p-1.5 shadow-card',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.exact
          ? location.pathname === item.to
          : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
        const Icon = item.icon

        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors min-h-[36px]',
              active
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-foreground/75 hover:text-foreground hover:bg-surface-hover',
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
