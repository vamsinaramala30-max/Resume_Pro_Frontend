import { useEffect, useState } from 'react';
import { Sparkles, Check, AlertCircle, RotateCcw } from 'lucide-react';
import Modal from '../ui/Modal.jsx';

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
  const [selected, setSelected] = useState({});

  useEffect(() => {
    if (!open) return;
    const init = {};
    for (const g of groups) {
      init[g.category] = new Set();
    }
    setSelected(init);
  }, [groups, open]);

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
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary-text shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </span>
          <span>Review AI Skill Suggestions</span>
        </span>
      }
      description="Select only the skills you genuinely have experience with before adding them to your resume."
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
          <span className="text-xs font-medium text-muted">
            {totalSelected} skill{totalSelected === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-muted hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={busy || totalSelected === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Add Selected Skills
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-400 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              {error}
            </span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                disabled={busy}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-bold"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" /> Retry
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
                    aria-pressed={Boolean(active)}
                    className={`w-full text-left rounded-xl border p-3 transition flex items-start gap-2.5 min-h-[44px] ${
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
                      {active && <Check className="w-3 h-3" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground">{skill.name}</div>
                      {skill.reason && <div className="text-xs text-muted mt-0.5">{skill.reason}</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
