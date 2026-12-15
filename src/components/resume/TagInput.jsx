import { useState } from 'react';
import { Plus, X } from 'lucide-react';

export default function TagInput({
  values,
  tags,
  onChange,
  placeholder = 'Type item and press Enter...',
  ariaLabel = 'Add tags',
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
    <div className="rounded-xl border border-border bg-background p-2 focus-within:border-primary transition">
      {resolvedValues.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {resolvedValues.map((tag, idx) => (
            <span
              key={`${tag}-${idx}`}
              className="inline-flex items-center gap-1 rounded-lg border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-foreground"
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label={`Remove ${tag}`}
                className="text-muted hover:text-rose-500 transition"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addTokens(draft);
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="flex-1 bg-transparent px-1.5 py-1 text-sm text-foreground outline-none"
        />
        {draft.trim() && (
          <button
            type="button"
            onClick={() => addTokens(draft)}
            className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground"
          >
            <Plus className="h-3 w-3" /> Add
          </button>
        )}
      </div>
    </div>
  );
}
