import * as React from 'react'
import { cn } from './Button'

const Textarea = React.forwardRef(({ className, error, id, ...props }, ref) => {
  const generatedId = React.useId()
  const textareaId = id || generatedId
  const errorId = error ? `${textareaId}-error` : undefined

  return (
    <div className="w-full space-y-1.5">
      <textarea
        id={textareaId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={errorId}
        className={cn(
          'flex min-h-[96px] w-full rounded-xl border border-input bg-surface px-3.5 sm:px-4 py-3 text-base sm:text-sm text-foreground ring-offset-background placeholder:text-muted/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-150',
          error && 'border-error focus-visible:ring-error',
          className,
        )}
        ref={ref}
        {...props}
      />
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-error">
          {error}
        </p>
      )}
    </div>
  )
})
Textarea.displayName = 'Textarea'

export { Textarea }
