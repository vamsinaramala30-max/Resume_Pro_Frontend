import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserCheck, Loader2, X, Check, AlertCircle } from 'lucide-react';
import { apiGetCareerProfile } from '../../lib/apiCareer.js';

const SECTION_OPTIONS = [
  { id: 'basics', label: 'Contact & Headline' },
  { id: 'summary', label: 'Career Summary' },
  { id: 'experience', label: 'Work Experience' },
  { id: 'education', label: 'Education' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'languages', label: 'Languages' },
];

export default function ImportCareerProfileModal({
  open,
  onClose,
  onApply,
  token,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);
  const [selected, setSelected] = useState(() => SECTION_OPTIONS.map((s) => s.id));
  const [mode, setMode] = useState('merge');

  useEffect(() => {
    if (!open || !token) return;
    let active = true;
    setLoading(true);
    setError('');
    apiGetCareerProfile()
      .then((res) => {
        if (!active) return;
        setProfile(res?.profile || null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to load Career Profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, token]);

  if (!open) return null;

  const toggleSection = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const countForSection = (id) => {
    if (!profile) return null;
    if (id === 'basics') return profile.headline || profile.location ? 'Ready' : 'Empty';
    if (id === 'summary') return profile.summary ? 'Ready' : 'Empty';
    const arr = profile[id];
    if (id === 'skills') {
      const total = (arr || []).reduce((acc, g) => acc + (g.items?.length || 0), 0);
      return `${total} skill${total === 1 ? '' : 's'}`;
    }
    return Array.isArray(arr) ? `${arr.length} item${arr.length === 1 ? '' : 's'}` : '0';
  };

  return (
    <div
      className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Import from Career Profile"
    >
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-base font-black text-foreground">Import from Career Profile</h2>
              <p className="text-xs text-muted">
                Reuse your verified profile entries without linking edits back to your profile.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-elevated"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {!token ? (
            <div className="rounded-2xl border border-border bg-surface-elevated p-5 text-center text-xs text-muted">
              Sign in to access your saved Career Profile.
            </div>
          ) : loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading Career Profile...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated p-3 text-xs">
                <span className="font-semibold text-foreground">Import Mode</span>
                <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
                  <button
                    type="button"
                    onClick={() => setMode('merge')}
                    className={`rounded-md px-3 py-1 font-bold transition ${
                      mode === 'merge' ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-foreground'
                    }`}
                  >
                    Merge New Items
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('replace')}
                    className={`rounded-md px-3 py-1 font-bold transition ${
                      mode === 'replace' ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-foreground'
                    }`}
                  >
                    Replace Selected
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2">
                {SECTION_OPTIONS.map((opt) => {
                  const checked = selected.includes(opt.id);
                  const countLabel = countForSection(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleSection(opt.id)}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                        checked
                          ? 'border-primary/50 bg-primary/10 text-foreground'
                          : 'border-border bg-surface-elevated text-muted hover:text-foreground'
                      }`}
                    >
                      <div>
                        <div className="font-bold">{opt.label}</div>
                        {countLabel && <div className="text-[10px] text-muted">{countLabel}</div>}
                      </div>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                          checked ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="text-[11px] text-muted flex items-center justify-between">
                <span>Future edits to this resume stay independent of your Career Profile.</span>
                <Link to="/career/profile" onClick={onClose} className="text-primary font-bold hover:underline shrink-0 ml-2">
                  Edit Profile →
                </Link>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-surface-elevated/40">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-surface-hover"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!profile || selected.length === 0 || loading}
            onClick={() => {
              onApply?.(profile, { sections: selected, mode });
              onClose?.();
            }}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
          >
            Apply to Resume
          </button>
        </div>
      </div>
    </div>
  );
}
