import { useId } from 'react';
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Trash2,
} from 'lucide-react';
import { cn } from '../ui/Button';
import { useTouchDevice } from '../../lib/hooks/useTouchDevice.js';

export function EditorField({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  action,
  className = '',
  children,
}) {
  return (
    <div className={cn('space-y-1.5 min-w-0', className)}>
      {(label || action) && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {label ? (
            <label
              htmlFor={htmlFor}
              className="text-xs font-bold uppercase tracking-wider text-muted"
            >
              {label}
              {required && (
                <span className="ml-1 text-error" aria-hidden="true">
                  *
                </span>
              )}
            </label>
          ) : (
            <span />
          )}
          {action}
        </div>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-error">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function EditorInput({
  label,
  error,
  hint,
  required,
  action,
  id,
  className = '',
  containerClassName = '',
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <EditorField
      label={label}
      htmlFor={inputId}
      required={required}
      hint={hint}
      error={error}
      action={action}
      className={containerClassName}
    >
      <input
        id={inputId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={errorId}
        className={cn(
          'flex min-h-[44px] w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 transition-colors',
          error && 'border-error focus-visible:ring-error',
          className
        )}
        {...props}
      />
    </EditorField>
  );
}

export function EditorTextarea({
  label,
  error,
  hint,
  required,
  action,
  id,
  rows = 3,
  className = '',
  containerClassName = '',
  ...props
}) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const errorId = error ? `${textareaId}-error` : undefined;

  return (
    <EditorField
      label={label}
      htmlFor={textareaId}
      required={required}
      hint={hint}
      error={error}
      action={action}
      className={containerClassName}
    >
      <textarea
        id={textareaId}
        rows={rows}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={errorId}
        className={cn(
          'flex min-h-[88px] w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 transition-colors leading-relaxed',
          error && 'border-error focus-visible:ring-error',
          className
        )}
        {...props}
      />
    </EditorField>
  );
}

export function EditorSelect({
  label,
  error,
  hint,
  required,
  action,
  id,
  className = '',
  containerClassName = '',
  children,
  ...props
}) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <EditorField
      label={label}
      htmlFor={selectId}
      required={required}
      hint={hint}
      error={error}
      action={action}
      className={containerClassName}
    >
      <select
        id={selectId}
        aria-invalid={error ? 'true' : undefined}
        className={cn(
          'flex min-h-[44px] w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base sm:text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 transition-colors',
          error && 'border-error focus-visible:ring-error',
          className
        )}
        {...props}
      >
        {children}
      </select>
    </EditorField>
  );
}

export function ReorderableItemCard({
  index,
  total,
  title,
  subtitle,
  badge,
  collapsed = false,
  onToggleCollapse,
  onMoveUp,
  onMoveDown,
  onRemove,
  removeLabel = 'Delete item',
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  isDragged = false,
  isDragOver = false,
  isTouch: isTouchProp,
  headerExtra,
  children,
}) {
  const detectedTouch = useTouchDevice();
  const isTouch = isTouchProp ?? detectedTouch;
  const canDrag = !isTouch && Boolean(onDragStart);

  return (
    <article
      draggable={canDrag}
      onDragStart={canDrag ? onDragStart : undefined}
      onDragOver={canDrag ? onDragOver : undefined}
      onDrop={canDrag ? onDrop : undefined}
      onDragEnd={canDrag ? onDragEnd : undefined}
      className={cn(
        'rounded-2xl border bg-surface p-3.5 sm:p-4 transition-all',
        isDragOver
          ? 'border-primary ring-2 ring-primary/25'
          : 'border-border',
        isDragged && 'opacity-60'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border/70">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {canDrag && (
            <span
              className="hidden sm:inline-flex items-center justify-center text-muted cursor-grab active:cursor-grabbing shrink-0"
              title="Drag to reorder"
              aria-hidden="true"
            >
              <GripVertical className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text truncate">
                {title || `Entry #${index + 1}`}
              </span>
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs text-muted truncate mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 flex-wrap">
          {headerExtra}
          {onMoveUp && (
            <button
              type="button"
              onClick={onMoveUp}
              disabled={index === 0}
              aria-label={`Move ${title || `entry ${index + 1}`} up`}
              title="Move up"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted hover:text-foreground disabled:opacity-35 transition"
            >
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {onMoveDown && (
            <button
              type="button"
              onClick={onMoveDown}
              disabled={index >= total - 1}
              aria-label={`Move ${title || `entry ${index + 1}`} down`}
              title="Move down"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted hover:text-foreground disabled:opacity-35 transition"
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              aria-label={collapsed ? `Expand ${title || 'entry'}` : `Collapse ${title || 'entry'}`}
              className="inline-flex min-h-[36px] items-center rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-semibold text-foreground hover:bg-surface-hover transition"
            >
              {collapsed ? 'Expand' : 'Collapse'}
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={removeLabel}
              title={removeLabel}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-error hover:bg-error/10 transition"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {!collapsed && <div className="pt-3.5 space-y-3.5">{children}</div>}
    </article>
  );
}
