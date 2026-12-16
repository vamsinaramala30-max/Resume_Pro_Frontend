import { forwardRef } from 'react'
import { clsx } from 'clsx'

/**
 * Glass Card Component
 * Features:
 * - Full glassmorphism effect
 * - Animated shine effect
 * - Multiple color variants
 */
const GlassCard = forwardRef(function GlassCard(
  {
    children,
    className = '',
    variant = 'default',
    hover = true,
    ...props
  },
  ref,
) {
  const variants = {
    default: 'bg-card border border-border shadow-card',
    gold: 'bg-card border border-primary/25 shadow-card',
    blue: 'bg-card border border-border shadow-card',
    purple: 'bg-card border border-border shadow-card',
    emerald: 'bg-card border border-success/25 shadow-card',
  }

  const hoverStyles = {
    default: 'hover:bg-surface-elevated hover:border-input',
    gold: 'hover:border-primary/40',
    blue: 'hover:bg-surface-elevated',
    purple: 'hover:bg-surface-elevated',
    emerald: 'hover:border-success/40',
  }

  return (
    <div
      ref={ref}
      className={clsx(
        'relative rounded-2xl p-6 transition-[background-color,border-color] duration-150',
        variants[variant] || variants.default,
        hover && (hoverStyles[variant] || hoverStyles.default),
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
})

export default GlassCard
