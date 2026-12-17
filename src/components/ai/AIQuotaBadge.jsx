import { Link } from 'react-router-dom';
import { Sparkles, AlertTriangle, RefreshCw } from 'lucide-react';

export default function AIQuotaBadge({ usage, available, loading, error, onRefresh, compact = false }) {
  if (loading && !usage) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-muted">
        <Sparkles className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} aria-hidden="true" />
        Checking AI quota
      </span>
    );
  }

  if (available === false) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary-text"
        title="External LLM is disabled; rule-based ATS, tailoring, and writing tools run at zero cost."
      >
        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        Zero-Cost Mode (Rule-Based)
      </span>
    );
  }

  if (error && !usage) {
    return (
      <button
        type="button"
        onClick={onRefresh}
        className="inline-flex items-center gap-1.5 rounded-md border border-error/30 bg-error/10 px-2.5 py-1 text-xs font-medium text-error hover:bg-error/15 transition-colors"
      >
        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        Retry quota check
      </button>
    );
  }

  if (!usage) return null;

  const remaining = usage.remaining ?? Math.max(0, (usage.limit || 0) - (usage.used || 0));
  const limit = usage.limit || 10;
  const depleted = remaining <= 0;

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums ${
          depleted
            ? 'border-error/30 bg-error/10 text-error'
            : remaining <= 2
            ? 'border-warning/30 bg-warning/10 text-warning'
            : 'border-border bg-surface-elevated text-muted-foreground'
        }`}
      >
        {compact ? `${remaining}/${limit} AI left` : `${remaining} of ${limit} AI requests left today`}
      </span>
      {!usage.isPremium && (depleted || !compact) && (
        <Link
          to="/plans"
          className="inline-flex items-center rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-primary-text hover:bg-surface-elevated transition-colors"
        >
          {depleted ? 'Upgrade for 150/day' : 'Pro: 150/day'}
        </Link>
      )}
    </div>
  );
}
