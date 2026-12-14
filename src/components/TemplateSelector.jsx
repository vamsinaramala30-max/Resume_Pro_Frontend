import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Check, Crown, Sparkles } from 'lucide-react';
import { TEMPLATE_LIST, TEMPLATE_SAMPLES } from '../lib/templateSamples.js';
import { useAuth } from '../lib/authStore.js';
import { isPremiumUser } from '../lib/premium.js';

export default function TemplateSelector({ template, setTemplate, savedTemplateId = null }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPremium = isPremiumUser(user);
  const [lockedPrompt, setLockedPrompt] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('all');

  const visibleTemplates = TEMPLATE_LIST.filter((t) => {
    if (categoryFilter === 'free') return !t.premium;
    if (categoryFilter === 'premium') return t.premium;
    return true;
  });

  const handleSelect = (t) => {
    const isGrandfathered = savedTemplateId && savedTemplateId === t.id;
    if (t.premium && !isPremium && !isGrandfathered) {
      setLockedPrompt(t);
      return;
    }
    setLockedPrompt(null);
    setTemplate(t.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-border bg-surface-elevated p-1 text-xs font-bold">
          {[
            { id: 'all', label: `All (${TEMPLATE_LIST.length})` },
            { id: 'free', label: 'Free' },
            { id: 'premium', label: 'Premium' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`rounded-lg px-3 py-1 transition ${
                categoryFilter === tab.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-muted">
          Switching templates preserves all your resume content.
        </span>
      </div>

      {lockedPrompt && (
        <div
          role="alert"
          className="rounded-2xl border border-primary/40 bg-primary/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <Crown className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-foreground">
                {lockedPrompt.label} is a Pro template
              </div>
              <p className="text-[11px] text-muted mt-0.5">
                Your current resume edits stay saved locally. Upgrade to Resume PRO to unlock all 9 templates.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLockedPrompt(null)}
              className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted hover:text-foreground"
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={() => navigate('/plans', { state: { upgrade: true, fromTemplate: lockedPrompt.id } })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground hover:brightness-110"
            >
              <Sparkles className="h-3.5 w-3.5" /> Upgrade to Pro
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleTemplates.map((t) => {
          const sample = TEMPLATE_SAMPLES[t.id] || {};
          const isActive = template === t.id;
          const isGrandfathered = savedTemplateId && savedTemplateId === t.id;
          const isLocked = t.premium && !isPremium && !isGrandfathered;

          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelect(t)}
              className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all ${
                isActive
                  ? 'border-primary bg-primary/10 ring-1 ring-primary/40'
                  : isLocked
                  ? 'border-border bg-surface-elevated/60 opacity-85 hover:border-primary/40'
                  : 'border-border bg-card hover:border-primary/50 hover:bg-surface-hover'
              }`}
              aria-pressed={isActive}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className="h-2.5 w-10 rounded-full"
                    style={{ background: sample.accent || '#c5a059' }}
                  />
                  {isLocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-500">
                      <Lock className="h-2.5 w-2.5" /> PRO
                    </span>
                  ) : t.premium ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
                      <Crown className="h-2.5 w-2.5" /> PRO
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-500">
                      FREE
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-foreground">{t.label}</div>
                <div className="text-[11px] text-muted mt-0.5 line-clamp-2">{t.tagline}</div>
              </div>

              {isActive && (
                <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-primary">
                  <Check className="h-3.5 w-3.5" /> Active
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
