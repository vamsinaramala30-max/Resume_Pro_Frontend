import { Check, Loader2, Sparkles, Wand2 } from 'lucide-react';
import { EditorTextarea } from '../SectionFormControls.jsx';

export default function SummarySection({
  summaryContent = '',
  onChangeSummary,
  aiBusyKey = '',
  onAiGenerate,
  onAiImprove,
}) {
  const words = summaryContent.trim()
    ? summaryContent.trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-foreground">Professional Summary</h2>
          <p className="text-xs text-muted mt-0.5">
            Write 2–4 crisp sentences highlighting experience, domain focus, and measurable impact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAiGenerate}
            disabled={Boolean(aiBusyKey)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-primary-text hover:bg-surface-hover disabled:opacity-50 transition"
          >
            {aiBusyKey === 'summary' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Generate with AI
          </button>

          {summaryContent.trim().length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onAiImprove('rewrite')}
                disabled={Boolean(aiBusyKey)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50 transition"
              >
                {aiBusyKey === 'improve-summary-rewrite' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                )}
                Rewrite
              </button>
              <button
                type="button"
                onClick={() => onAiImprove('grammar')}
                disabled={Boolean(aiBusyKey)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50 transition"
              >
                {aiBusyKey === 'improve-summary-grammar' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                )}
                Fix Grammar
              </button>
            </>
          )}
        </div>
      </div>

      <EditorTextarea
        label="Summary Content"
        rows={6}
        value={summaryContent}
        onChange={(e) => onChangeSummary(e.target.value)}
        placeholder="Results-driven software engineer with 4+ years building resilient APIs and accessible web products..."
        hint={`${words} ${words === 1 ? 'word' : 'words'} • Recommended: 35–75 words for ATS and recruiter scannability.`}
      />
    </div>
  );
}
