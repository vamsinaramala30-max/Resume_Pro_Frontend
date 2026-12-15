import { useEffect, useState } from 'react';
import { X, Sparkles, Check, AlertCircle, RotateCcw } from 'lucide-react';

export default function SkillsSuggestionModal({
  open,
  groups = [],
  note = '',
  busy = false,
  error = '',
  onRetry,
  onApply,
  onClose,
}) {
  const [selected, setSelected] = useState({}); // { [category]: Set<string> }

  useEffect(() => {
    if (!open) return;
    const init = {};
    for (const g of groups) {
      init[g.category] = new Set();
    }
    setSelected(init);
  }, [groups, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleSkill = (category, name) => {
    setSelected((prev) => {
      const next = { ...prev };
      const set = new Set(next[category] || []);
      if (set.has(name)) set.delete(name);
      else set.add(name);
      next[category] = set;
      return next;
    });
  };

  const totalSelected = Object.values(selected).reduce((acc, s) => acc + (s?.size || 0), 0);

  const handleConfirm = () => {
    const out = {};
    for (const [cat, set] of Object.entries(selected)) {
      if (set && set.size > 0) out[cat] = Array.from(set);
    }
    onApply?.(out);
  };

  return (
    <div className="fixed inset-0 z-[1500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="skills-suggest-title"
        className="w-full max-w-2xl rounded-3xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 id="skills-suggest-title" className="text-base font-bold text-foreground">
                Review AI Skill Suggestions
              </h3>
              <p className="text-xs text-muted">
                Select only the skills you genuinely have experience with before adding them to your resume.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close skill suggestions"
            className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-elevated"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </span>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  disabled={busy}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-bold"
                >
                  <RotateCcw className="w-3 h-3" /> Retry
                </button>
              )}
            </div>
          )}

          {note && (
            <div className="rounded-xl border border-border bg-surface-elevated p-3 text-xs text-muted">
              {note}
            </div>
          )}

          {groups.map((group) => (
            <div key={group.category} className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-foreground">
                {group.category}
              </div>
              <div className="space-y-2">
                {(group.skills || []).map((skill) => {
                  const active = selected[group.category]?.has(skill.name);
                  return (
                    <button
                      key={skill.name}
                      type="button"
                      onClick={() => toggleSkill(group.category, skill.name)}
                      className={`w-full text-left rounded-xl border p-2.5 transition flex items-start gap-2.5 ${
                        active
                          ? 'border-primary bg-primary/10'
                          : 'border-border bg-card hover:border-primary/40'
                      }`}
                    >
                      <span
                        className={`mt-0.5 h-4 w-4 rounded flex items-center justify-center border shrink-0 ${
                          active
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'border-border bg-background'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-foreground">{skill.name}</div>
                        {skill.reason && <div className="text-[11px] text-muted mt-0.5">{skill.reason}</div>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-border bg-surface-elevated/50">
          <span className="text-xs text-muted">
            {totalSelected} skill{totalSelected === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-muted hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={busy || totalSelected === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              Add Selected Skills
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
