import { useEffect, useState } from 'react';
import { X, Sparkles, Check, RotateCcw, AlertCircle } from 'lucide-react';

export default function AISuggestionModal({
  open,
  title = 'Review AI Suggestion',
  subtitle = 'Review and edit before applying to your resume. Your original text will not be overwritten until you approve.',
  originalText = '',
  suggestedText = '',
  explanation = '',
  changes = [],
  onApprove,
  onRegenerate,
  onClose,
  busy = false,
  error = '',
}) {
  const [draft, setDraft] = useState(suggestedText || '');

  useEffect(() => {
    setDraft(suggestedText || '');
  }, [suggestedText, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-suggestion-title"
        className="w-full max-w-2xl rounded-3xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 id="ai-suggestion-title" className="text-base font-bold text-foreground">
                {title}
              </h3>
              <p className="text-xs text-muted">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close suggestion review"
            className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-elevated"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </span>
              {onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  disabled={busy}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-bold hover:bg-rose-500/30"
                >
                  <RotateCcw className="w-3 h-3" /> Retry
                </button>
              )}
            </div>
          )}

          {originalText ? (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted mb-1.5">
                Current Content (Preserved)
              </div>
              <div className="rounded-xl border border-border bg-surface-elevated p-3 text-xs text-muted whitespace-pre-wrap max-h-36 overflow-y-auto">
                {originalText}
              </div>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="ai-suggested-draft"
              className="block text-[11px] font-bold uppercase tracking-wider text-primary mb-1.5"
            >
              AI Suggested Content (Editable Before Applying)
            </label>
            <textarea
              id="ai-suggested-draft"
              rows={6}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={busy}
              className="w-full rounded-xl border border-primary/40 bg-background p-3 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>

          {(explanation || (changes && changes.length > 0)) && (
            <div className="rounded-xl border border-border bg-surface-elevated p-3.5 space-y-2 text-xs">
              {explanation && (
                <div>
                  <span className="font-bold text-foreground">Why this helps: </span>
                  <span className="text-muted">{explanation}</span>
                </div>
              )}
              {changes?.length > 0 && (
                <ul className="list-disc pl-4 space-y-1 text-muted">
                  {changes.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-t border-border bg-surface-elevated/50">
          <div>
            {onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                {busy ? 'Generating...' : 'Regenerate'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-muted hover:text-foreground"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => onApprove?.(draft.trim())}
              disabled={busy || !draft.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              Approve &amp; Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
