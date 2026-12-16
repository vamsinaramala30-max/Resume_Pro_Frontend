import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Check, AlertCircle } from 'lucide-react';
import { Modal, Button } from '../ui/index.jsx';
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
  const [skillEvidence, setSkillEvidence] = useState(null);
  const [assessedSkillsOnly, setAssessedSkillsOnly] = useState(false);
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
        setSkillEvidence(res?.skillEvidence || null);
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
      const assessedCount = skillEvidence?.assessed?.length || 0;
      return assessedCount > 0
        ? `${total} saved • ${assessedCount} assessed`
        : `${total} skill${total === 1 ? '' : 's'}`;
    }
    return Array.isArray(arr) ? `${arr.length} item${arr.length === 1 ? '' : 's'}` : '0';
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import from Career Profile"
      description="Reuse entries from your saved Career Profile without linking future resume edits back to your profile."
      size="md"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!profile || selected.length === 0 || loading}
            onClick={() => {
              const filteredProfile =
                assessedSkillsOnly && skillEvidence?.assessed?.length > 0
                  ? {
                      ...profile,
                      skills: [
                        {
                          id: 'assessed-skills-import',
                          category: 'Verified Assessed Skills',
                          items: skillEvidence.assessed.map((s) => s.name),
                          entries: skillEvidence.assessed.map((s) => ({
                            name: s.name,
                            level: s.proficiencyBand || '',
                            yearsOfExperience: null,
                          })),
                        },
                      ],
                    }
                  : profile;
              onApply?.(filteredProfile, { sections: selected, mode });
              onClose?.();
            }}
          >
            Apply to Resume
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!token ? (
          <div className="rounded-2xl border border-border bg-surface-elevated p-5 text-center text-xs text-muted">
            Sign in to access your saved Career Profile.
          </div>
        ) : loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin text-primary-text" /> Loading Career Profile...
          </div>
        ) : error ? (
          <div role="alert" className="rounded-xl border border-error/30 bg-error/10 p-4 text-xs text-error flex items-center gap-2">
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
                    aria-pressed={checked}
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

            {skillEvidence?.assessed?.length > 0 && selected.includes('skills') && (
              <label className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs cursor-pointer">
                <div>
                  <div className="font-bold text-foreground">
                    Import only verified Assessed Skills ({skillEvidence.assessed.length})
                  </div>
                  <div className="text-[11px] text-muted">
                    Excludes unassessed self-reported profile skills when importing the Skills section.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={assessedSkillsOnly}
                  onChange={(e) => setAssessedSkillsOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-primary shrink-0"
                />
              </label>
            )}

            <div className="text-[11px] text-muted flex items-center justify-between gap-2">
              <span>This resume remains an independent snapshot after importing.</span>
              <Link to="/career/profile" onClick={onClose} className="text-primary-text font-bold hover:underline shrink-0">
                Edit Profile →
              </Link>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
