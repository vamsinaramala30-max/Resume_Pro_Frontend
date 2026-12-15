import { Link } from 'react-router-dom';
import { Sparkles, AlertTriangle, RefreshCw, Crown } from 'lucide-react';

export default function AIQuotaBadge({ usage, available, loading, error, onRefresh, compact = false }) {
  if (loading && !usage) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-muted">
        <Sparkles className="h-3 w-3 text-primary animate-pulse" />
        Checking AI quota...
      </span>
    );
  }

  if (available === false) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-500">
        <AlertTriangle className="h-3 w-3" />
        AI Provider Not Configured
      </span>
    );
  }

  if (error && !usage) {
    return (
      <button
        type="button"
        onClick={onRefresh}
        className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/20"
      >
        <RefreshCw className="h-3 w-3" />
        Retry Quota Check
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
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
          depleted
            ? 'border-rose-500/30 bg-rose-500/10 text-rose-500'
            : remaining <= 2
            ? 'border-amber-500/30 bg-amber-500/10 text-amber-500'
            : 'border-primary/25 bg-primary/10 text-primary'
        }`}
      >
        <Sparkles className="h-3 w-3" />
        {compact ? `${remaining}/${limit} AI left` : `${remaining} of ${limit} AI requests left today`}
      </span>
      {!usage.isPremium && (depleted || !compact) && (
        <Link
          to="/plans"
          className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-card px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary/10 transition"
        >
          <Crown className="h-3 w-3" />
          {depleted ? 'Upgrade for 150/day' : 'Pro: 150/day'}
        </Link>
      )}
    </div>
  );
}
