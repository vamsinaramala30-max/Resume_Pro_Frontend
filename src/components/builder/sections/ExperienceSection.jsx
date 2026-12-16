import { Check, Loader2, Plus, Wand2 } from 'lucide-react';
import { EditorInput, EditorTextarea, ReorderableItemCard } from '../SectionFormControls.jsx';
import { newExperienceItem } from '../../../lib/resume/schemaV2.js';
import { useTouchDevice } from '../../../lib/hooks/useTouchDevice.js';

export default function ExperienceSection({
  experience = [],
  onChange,
  onMoveItem,
  onReorder,
  aiBusyKey = '',
  onAiImproveExperience,
}) {
  const isTouch = useTouchDevice();

  const updateAt = (idx, patch, immediate = false) => {
    const next = [...experience];
    next[idx] = { ...next[idx], ...patch };
    onChange(next, immediate);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-foreground">Work Experience</h2>
          <p className="text-xs text-muted mt-0.5">
            {isTouch
              ? 'Use Move Up / Move Down to reorder roles, and quantify key achievements.'
              : 'Drag or move roles, add location/employment type, and quantify achievements.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChange((prev) => [...prev, newExperienceItem()], true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95 transition shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Role
        </button>
      </div>

      {experience.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-foreground">No experience entries yet</p>
          <p className="text-xs text-muted">
            Click &ldquo;Add Role&rdquo; to add full-time experience, internships, or freelance work.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {experience.map((exp, idx) => (
            <ReorderableItemCard
              key={exp.id || idx}
              index={idx}
              total={experience.length}
              title={exp.role || `Role #${idx + 1}`}
              subtitle={[exp.company, exp.startDate && `${exp.startDate} – ${exp.current ? 'Present' : exp.endDate || ''}`]
                .filter(Boolean)
                .join(' • ')}
              isTouch={isTouch}
              onMoveUp={() => onMoveItem('experience', idx, -1)}
              onMoveDown={() => onMoveItem('experience', idx, 1)}
              onRemove={() =>
                onChange(
                  experience.filter((_, i) => i !== idx),
                  true
                )
              }
              removeLabel={`Delete role ${exp.role || idx + 1}`}
              onDragStart={
                onReorder
                  ? (e) => e.dataTransfer.setData('text/plain', String(idx))
                  : undefined
              }
              onDragOver={onReorder ? (e) => e.preventDefault() : undefined}
              onDrop={
                onReorder
                  ? (e) => {
                      e.preventDefault();
                      const from = Number(e.dataTransfer.getData('text/plain'));
                      if (Number.isFinite(from)) onReorder('experience', from, idx);
                    }
                  : undefined
              }
              headerExtra={
                <>
                  <button
                    type="button"
                    onClick={() => onAiImproveExperience(idx, 'rewrite')}
                    disabled={Boolean(aiBusyKey)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-bold text-primary-text hover:bg-surface-hover disabled:opacity-50 transition"
                    title="AI Rewrite bullets for impact"
                  >
                    {aiBusyKey === `exp-${idx}-rewrite` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Rewrite</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAiImproveExperience(idx, 'grammar')}
                    disabled={Boolean(aiBusyKey)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50 transition"
                    title="Fix bullet grammar"
                  >
                    {aiBusyKey === `exp-${idx}-grammar` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                    )}
                    <span>Grammar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAiImproveExperience(idx, 'impact')}
                    disabled={Boolean(aiBusyKey)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50 transition"
                    title="Strengthen action verbs & outcome clarity without inventing metrics"
                  >
                    <span>Impact</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAiImproveExperience(idx, 'concise')}
                    disabled={Boolean(aiBusyKey)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50 transition"
                    title="Make bullets crisper and easier to scan"
                  >
                    <span>Concise</span>
                  </button>
                </>
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <EditorInput
                  label="Job Title"
                  placeholder="Job Title (e.g. Software Engineer)"
                  value={exp.role || ''}
                  onChange={(e) => updateAt(idx, { role: e.target.value })}
                />
                <EditorInput
                  label="Company Name"
                  placeholder="Company Name"
                  value={exp.company || ''}
                  onChange={(e) => updateAt(idx, { company: e.target.value })}
                />
                <EditorInput
                  label="Location"
                  placeholder="Location (e.g. Bengaluru / Remote)"
                  value={exp.location || ''}
                  onChange={(e) => updateAt(idx, { location: e.target.value })}
                />
                <EditorInput
                  label="Employment Type"
                  placeholder="Employment Type (e.g. Full-time, Intern)"
                  value={exp.employmentType || ''}
                  onChange={(e) => updateAt(idx, { employmentType: e.target.value })}
                />
                <EditorInput
                  label="Start Date"
                  placeholder="Start Date (e.g. Jan 2023)"
                  value={exp.startDate || ''}
                  onChange={(e) => updateAt(idx, { startDate: e.target.value })}
                />
                <div className="space-y-1.5">
                  <EditorInput
                    label="End Date"
                    placeholder={exp.current ? 'Present' : 'End Date (e.g. Dec 2025)'}
                    disabled={Boolean(exp.current)}
                    value={exp.current ? '' : exp.endDate || ''}
                    onChange={(e) => updateAt(idx, { endDate: e.target.value })}
                  />
                  <label className="inline-flex min-h-[36px] items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(exp.current)}
                      onChange={(e) =>
                        updateAt(
                          idx,
                          {
                            current: e.target.checked,
                            endDate: e.target.checked ? '' : exp.endDate,
                          },
                          true
                        )
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    I currently work here
                  </label>
                </div>
              </div>

              <EditorInput
                label="Role Context (Optional)"
                placeholder="Brief context about scope or team..."
                value={exp.summary || ''}
                onChange={(e) => updateAt(idx, { summary: e.target.value })}
              />

              <EditorTextarea
                label="Achievement Bullets (One Per Line)"
                rows={4}
                placeholder="Built microservices handling 50k RPM, reducing p95 latency by 35%."
                value={(exp.bullets || []).join('\n')}
                onChange={(e) => updateAt(idx, { bullets: e.target.value.split('\n') })}
                hint="Start bullets with strong action verbs and include measurable numbers or scope."
              />
            </ReorderableItemCard>
          ))}
        </div>
      )}
    </div>
  );
}
