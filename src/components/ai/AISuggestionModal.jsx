import { useEffect, useState } from 'react';
import { Sparkles, Check, RotateCcw, AlertCircle } from 'lucide-react';
import Modal from '../ui/Modal.jsx';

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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary-text shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="truncate">{title}</span>
        </span>
      }
      description={subtitle}
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
          <div>
            {onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                disabled={busy}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
                {busy ? 'Generating...' : 'Regenerate'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-muted hover:text-foreground"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => onApprove?.(draft.trim())}
              disabled={busy || !draft.trim()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Approve &amp; Apply
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-400 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="break-words">{error}</span>
            </span>
            {onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                disabled={busy}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-bold hover:bg-rose-500/30 shrink-0"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" /> Retry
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
            className="block text-[11px] font-bold uppercase tracking-wider text-primary-text mb-1.5"
          >
            AI Suggested Content (Editable Before Applying)
          </label>
          <textarea
            id="ai-suggested-draft"
            rows={6}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={busy}
            className="w-full rounded-xl border border-primary/40 bg-background p-3 text-base sm:text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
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
    </Modal>
  );
}
