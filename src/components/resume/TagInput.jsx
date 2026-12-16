import { useState } from 'react';
import { Plus, X } from 'lucide-react';

export default function TagInput({
  values,
  tags,
  onChange,
  placeholder = 'Type item and press Enter...',
  ariaLabel = 'Add tags',
  id,
}) {
  const [draft, setDraft] = useState('');
  const resolvedValues = Array.isArray(values) ? values : Array.isArray(tags) ? tags : [];

  const addTokens = (raw) => {
    const tokens = String(raw || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;
    const existing = new Set(resolvedValues.map((v) => v.toLowerCase()));
    const next = [...resolvedValues];
    for (const token of tokens) {
      if (!existing.has(token.toLowerCase())) {
        existing.add(token.toLowerCase());
        next.push(token);
      }
    }
    onChange?.(next);
    setDraft('');
  };

  const removeAt = (idx) => {
    onChange?.(resolvedValues.filter((_, i) => i !== idx));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (draft.trim()) addTokens(draft);
    } else if (e.key === 'Backspace' && !draft && resolvedValues.length > 0) {
      removeAt(resolvedValues.length - 1);
    }
  };

  return (
    <div className="rounded-xl border border-input bg-background p-2 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition">
      {resolvedValues.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {resolvedValues.map((tag, idx) => (
            <span
              key={`${tag}-${idx}`}
              className="inline-flex items-center gap-1 rounded-lg border border-primary/25 bg-primary/10 pl-2.5 pr-1 py-1 text-xs font-semibold text-foreground max-w-full"
            >
              <span className="truncate max-w-[200px]">{tag}</span>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label={`Remove ${tag}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted hover:text-error hover:bg-error/10 transition shrink-0"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addTokens(draft);
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="flex-1 min-w-0 bg-transparent px-1.5 py-1.5 text-base sm:text-sm text-foreground placeholder:text-muted/75 outline-none"
        />
        {draft.trim() && (
          <button
            type="button"
            onClick={() => addTokens(draft)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shrink-0 hover:brightness-110 transition"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
          </button>
        )}
      </div>
    </div>
  );
}
