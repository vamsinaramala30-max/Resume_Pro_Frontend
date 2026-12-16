import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from './Button'

const Select = React.forwardRef(({ className, error, id, children, ...props }, ref) => {
  const generatedId = React.useId()
  const selectId = id || generatedId
  const errorId = error ? `${selectId}-error` : undefined

  return (
    <div className="w-full space-y-1.5">
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={errorId}
          className={cn(
            'flex h-11 w-full appearance-none rounded-xl border border-input bg-surface pl-3.5 sm:pl-4 pr-10 py-2.5 text-base sm:text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-150',
            error && 'border-error focus-visible:ring-error',
            className,
          )}
          ref={ref}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
          aria-hidden="true"
        />
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-error">
          {error}
        </p>
      )}
    </div>
  )
})
Select.displayName = 'Select'

export { Select }
