import { useId } from 'react'
import { cn } from './ui/Button'

export default function FloatingInput({
  id,
  label,
  value,
  onChange,
  type = 'text',
  placeholder = '',
  error,
  name,
  inputMode,
  autoComplete,
  accept,
  icon: Icon,
  disabled,
  maxLength,
}) {
  const generatedId = useId()
  const inputId = id || generatedId
  const errorId = error ? `${inputId}-error` : undefined
  const iconOffset = Icon ? 'pl-11 pr-4' : 'px-4'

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
      <div className="relative group">
        {Icon && (
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-primary-text transition duration-200 pointer-events-none">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
        <input
          id={inputId}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          inputMode={inputMode}
          autoComplete={autoComplete}
          accept={accept}
          disabled={disabled}
          maxLength={maxLength}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={errorId}
          className={cn(
            'w-full min-h-[44px] rounded-xl bg-surface border py-2.5 text-sm text-foreground placeholder:text-muted/75 outline-none transition duration-150',
            iconOffset,
            error
              ? 'border-error focus:border-error focus:ring-2 focus:ring-error/25'
              : 'border-input focus:border-primary focus:ring-2 focus:ring-ring/25',
            disabled && 'opacity-50 cursor-not-allowed',
          )}
        />
      </div>
      {error && (
        <div id={errorId} role="alert" className="text-xs text-error font-medium px-0.5">
          {error}
        </div>
      )}
    </div>
  )
}
