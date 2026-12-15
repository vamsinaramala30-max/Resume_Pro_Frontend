import { useId } from 'react'
import { cn } from './ui/Button'

export default function FloatingTextArea({
  id,
  label,
  value,
  onChange,
  placeholder = '',
  error,
  rows = 4,
  disabled,
}) {
  const generatedId = useId()
  const inputId = id || generatedId
  const errorId = error ? `${inputId}-error` : undefined

  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <div className="flex justify-between items-center px-0.5">
          <label
            htmlFor={inputId}
            className="text-xs font-semibold text-muted uppercase tracking-wider"
          >
            {label}
          </label>
        </div>
      )}
      <textarea
        id={inputId}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={errorId}
        className={cn(
          'w-full rounded-xl bg-surface border py-3 px-4 text-sm text-foreground placeholder:text-muted/75 outline-none transition duration-150 resize-y',
          error
            ? 'border-error focus:border-error focus:ring-2 focus:ring-error/25'
            : 'border-input focus:border-primary focus:ring-2 focus:ring-ring/25',
          disabled && 'opacity-50 cursor-not-allowed',
        )}
      />
      {error && (
        <div id={errorId} role="alert" className="text-xs text-error font-medium px-0.5">
          {error}
        </div>
      )}
    </div>
  )
}
