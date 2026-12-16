import * as React from "react"
import { cn } from "./Button"

const Input = React.forwardRef(({ className, type, error, id, ...props }, ref) => {
  const generatedId = React.useId()
  const inputId = id || generatedId
  const errorId = error ? `${inputId}-error` : undefined

  return (
    <div className="w-full space-y-1.5">
      <input
        id={inputId}
        type={type}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={errorId}
        className={cn(
          "flex h-11 w-full rounded-xl border border-input bg-surface px-3.5 sm:px-4 py-2.5 text-base sm:text-sm text-foreground ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-150",
          error && "border-error focus-visible:ring-error",
          className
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
Input.displayName = "Input"

export { Input }
