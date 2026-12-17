import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2, Plus, Sparkles, AlertCircle, ShieldCheck } from 'lucide-react';
import { EditorInput, ReorderableItemCard } from '../SectionFormControls.jsx';
import TagInput from '../../resume/TagInput.jsx';
import {
  newSkillGroup,
  syncSkillGroupEntries,
} from '../../../lib/resume/schemaV2.js';
import { useTouchDevice } from '../../../lib/hooks/useTouchDevice.js';
import {
  classifyClientSkillEvidence,
  normalizeSkillToken,
} from '../../../lib/skills/skillEvidenceClient.js';

export default function SkillsSection({
  skills = [],
  experience = [],
  projects = [],
  careerProfile = null,
  backendSkillEvidence = null,
  onChange,
  onMoveItem,
  aiBusyKey = '',
  onAiSuggestSkills,
  onImportVerifiedSkills = null,
}) {
  const isTouch = useTouchDevice();

  const updateGroup = (idx, nextGroup, immediate = false) => {
    const next = [...skills];
    next[idx] = nextGroup;
    onChange(next, immediate);
  };

  const classification = useMemo(
    () =>
      classifyClientSkillEvidence({
        resume: { skills, experience, projects },
        profile: careerProfile,
        backendSkillEvidence,
      }),
    [skills, experience, projects, careerProfile, backendSkillEvidence]
  );

  const toggleSkillOnResume = (skillName, defaultCategory = 'Verified & Technical Skills') => {
    const token = normalizeSkillToken(skillName);
    if (!token) return;
    onChange((prev = []) => {
      const existsInGroupIdx = prev.findIndex((g) =>
        (g.items || []).some((it) => normalizeSkillToken(it) === token)
      );
      if (existsInGroupIdx >= 0) {
        return prev.map((g, i) => {
          if (i !== existsInGroupIdx) return g;
          const nextItems = (g.items || []).filter((it) => normalizeSkillToken(it) !== token);
          return syncSkillGroupEntries(g, nextItems);
        });
      }
      if (prev.length === 0) {
        const fresh = newSkillGroup(defaultCategory);
        return [syncSkillGroupEntries(fresh, [skillName])];
      }
      const first = prev[0];
      const nextItems = [...(first.items || []), skillName];
      return prev.map((g, i) => (i === 0 ? syncSkillGroupEntries(g, nextItems) : g));
    }, true);
  };

  const assessedSkills = classification.assessed;
  const supportedSuggestions = classification.all.filter(
    (s) => !s.isAssessed && (s.isExperienceSupported || s.isProjectSupported)
  );
  const pendingSkills = classification.pendingAssessment;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-foreground">Skills</h2>
          <p className="text-xs text-muted mt-0.5">
            Choose which assessed, project-supported, experience-supported, or self-reported skills appear on this resume. Passing an assessment never auto-claims work experience.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onImportVerifiedSkills && (
            <button
              type="button"
              onClick={onImportVerifiedSkills}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 transition"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Import Verified Skills
            </button>
          )}

          <button
            type="button"
            onClick={onAiSuggestSkills}
            disabled={Boolean(aiBusyKey)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-primary-text hover:bg-surface-hover disabled:opacity-50 transition"
          >
            {aiBusyKey === 'skills' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Suggest Skills
          </button>

          <button
            type="button"
            onClick={() => onChange((prev) => [...prev, newSkillGroup('Other Skills')], true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95 transition"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Group
          </button>
        </div>
      </div>

      {/* User-Controlled Skill Evidence Selector (Assessed, Project-Supported, Experience-Supported, Pending) */}
      {(assessedSkills.length > 0 || supportedSuggestions.length > 0 || pendingSkills.length > 0) && (
        <div className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-foreground">
              Skill Evidence &amp; Selection Controls
            </span>
            <Link to="/skills" className="text-[11px] font-bold text-primary-text hover:underline">
              Assess More Skills →
            </Link>
          </div>

          {assessedSkills.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Assessed Skills ({assessedSkills.length}) — Click to Include / Exclude
              </div>
              <div className="flex flex-wrap gap-1.5">
                {assessedSkills.map((sk) => (
                  <button
                    key={sk.name}
                    type="button"
                    onClick={() => toggleSkillOnResume(sk.name, 'Verified Assessed Skills')}
                    aria-pressed={sk.onResume}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-semibold transition ${
                      sk.onResume
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-border bg-card text-muted hover:text-foreground hover:border-emerald-500/30'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{sk.name}</span>
                    {sk.bestScorePercent !== null && (
                      <span className="font-mono text-[11px] font-medium tabular-nums opacity-85">
                        {sk.bestScorePercent}%
                      </span>
                    )}
                    <span className="text-[10px] font-bold">
                      {sk.onResume ? '• On Resume' : '+ Add'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {supportedSuggestions.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                Experience &amp; Project-Supported Skills ({supportedSuggestions.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {supportedSuggestions.map((sk) => (
                  <button
                    key={sk.name}
                    type="button"
                    onClick={() => toggleSkillOnResume(sk.name, 'Technical Skills')}
                    aria-pressed={sk.onResume}
                    title={
                      sk.isExperienceSupported
                        ? `Supported by Experience: ${sk.supportingExperience.join(', ')}`
                        : `Supported by Projects: ${sk.supportingProjects.join(', ')}`
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 font-semibold transition ${
                      sk.onResume
                        ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                        : 'border-border bg-card text-muted hover:text-foreground'
                    }`}
                  >
                    <span>{sk.name}</span>
                    <span className="text-[10px] opacity-80">
                      {sk.isExperienceSupported ? 'Experience' : 'Project'}
                    </span>
                    <span className="text-[10px] font-bold">
                      {sk.onResume ? '✓' : '+ Add'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {pendingSkills.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Pending Assessments ({pendingSkills.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pendingSkills.map((sk) => (
                  <Link
                    key={sk.name}
                    to={sk.skillId ? `/skills/assess/${sk.skillId}` : '/skills'}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-300 hover:border-amber-500/50 transition"
                  >
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    <span>{sk.name}</span>
                    <span className="text-[10px] font-bold">Assess →</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {skills.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-foreground">No skill groups added</p>
          <p className="text-xs text-muted">
            Group your skills into clear categories like Languages, Frameworks, and Cloud Tools.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {skills.map((group, idx) => (
            <ReorderableItemCard
              key={group.id || idx}
              index={idx}
              total={skills.length}
              title={group.category || `Skill Group #${idx + 1}`}
              subtitle={`${(group.items || []).length} skill${(group.items || []).length === 1 ? '' : 's'}`}
              isTouch={isTouch}
              onMoveUp={() => onMoveItem('skills', idx, -1)}
              onMoveDown={() => onMoveItem('skills', idx, 1)}
              onRemove={() =>
                onChange(
                  skills.filter((_, i) => i !== idx),
                  true
                )
              }
              removeLabel={`Delete skill group ${group.category || idx + 1}`}
            >
              <EditorInput
                label="Category Name"
                placeholder="e.g. Technical Skills"
                value={group.category || ''}
                onChange={(e) => updateGroup(idx, { ...group, category: e.target.value })}
              />

              <div className="space-y-1.5">
                <span className="block text-xs font-bold uppercase tracking-wider text-muted">
                  Skills in {group.category || 'Category'}
                </span>
                <TagInput
                  values={group.items || []}
                  onChange={(items) => updateGroup(idx, syncSkillGroupEntries(group, items), true)}
                  placeholder="Add skills (React, TypeScript, Node.js...)"
                  ariaLabel={`Skills for ${group.category || 'category'}`}
                />
                {(group.items || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(group.items || []).map((skillName) => {
                      const ev = classification.byKey.get(normalizeSkillToken(skillName));
                      let label = 'Self-Reported';
                      let cls = 'border-border bg-surface text-muted';
                      if (ev?.isAssessed) {
                        label = `Assessed ${ev.bestScorePercent ?? ''}%`;
                        cls = 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400';
                      } else if (ev?.isExperienceSupported) {
                        label = 'Experience-Supported';
                        cls = 'border-sky-500/30 bg-sky-500/10 text-sky-400';
                      } else if (ev?.isProjectSupported) {
                        label = 'Project-Supported';
                        cls = 'border-violet-500/30 bg-violet-500/10 text-violet-300';
                      } else if (ev?.isPendingAssessment || ev?.isFailedAssessment) {
                        label = ev?.isFailedAssessment ? 'Retake Needed' : 'Pending Assessment';
                        cls = 'border-amber-500/30 bg-amber-500/10 text-amber-400';
                      }
                      return (
                        <span
                          key={skillName}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${cls}`}
                        >
                          <span>{skillName}:</span>
                          <span className="font-bold">{label}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </ReorderableItemCard>
          ))}
        </div>
      )}
    </div>
  );
}
