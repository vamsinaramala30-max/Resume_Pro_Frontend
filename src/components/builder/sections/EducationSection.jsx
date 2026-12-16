import { Plus } from 'lucide-react';
import { EditorInput, ReorderableItemCard } from '../SectionFormControls.jsx';
import { newEducationItem } from '../../../lib/resume/schemaV2.js';
import { useTouchDevice } from '../../../lib/hooks/useTouchDevice.js';

export default function EducationSection({
  education = [],
  onChange,
  onMoveItem,
  onReorder,
}) {
  const isTouch = useTouchDevice();

  const updateAt = (idx, patch) => {
    const next = [...education];
    next[idx] = { ...next[idx], ...patch };
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-foreground">Education</h2>
          <p className="text-xs text-muted mt-0.5">
            Include degrees, institutions, graduation dates, and optional grades or coursework.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange((prev) => [...prev, newEducationItem()], true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95 transition shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Education
        </button>
      </div>

      {education.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-foreground">No education entries added yet</p>
          <p className="text-xs text-muted">
            Add your highest degree, bootcamp, or relevant academic credentials.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {education.map((edu, idx) => (
            <ReorderableItemCard
              key={edu.id || idx}
              index={idx}
              total={education.length}
              title={
                [edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ') ||
                `Education #${idx + 1}`
              }
              subtitle={[edu.institution, edu.endDate].filter(Boolean).join(' • ')}
              isTouch={isTouch}
              onMoveUp={() => onMoveItem('education', idx, -1)}
              onMoveDown={() => onMoveItem('education', idx, 1)}
              onRemove={() =>
                onChange(
                  education.filter((_, i) => i !== idx),
                  true
                )
              }
              removeLabel={`Delete education entry ${edu.degree || idx + 1}`}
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
                      if (Number.isFinite(from)) onReorder('education', from, idx);
                    }
                  : undefined
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <EditorInput
                  label="Degree"
                  placeholder="Degree (e.g. B.Tech)"
                  value={edu.degree || ''}
                  onChange={(e) => updateAt(idx, { degree: e.target.value })}
                />
                <EditorInput
                  label="Field of Study"
                  placeholder="Field of Study (e.g. Computer Science)"
                  value={edu.fieldOfStudy || ''}
                  onChange={(e) => updateAt(idx, { fieldOfStudy: e.target.value })}
                />
                <EditorInput
                  label="Institution / University"
                  placeholder="Institution / University"
                  value={edu.institution || ''}
                  onChange={(e) => updateAt(idx, { institution: e.target.value })}
                />
                <EditorInput
                  label="Location"
                  placeholder="Location (e.g. Delhi, India)"
                  value={edu.location || ''}
                  onChange={(e) => updateAt(idx, { location: e.target.value })}
                />
                <EditorInput
                  label="Start Year / Date"
                  placeholder="Start Year (e.g. 2020)"
                  value={edu.startDate || ''}
                  onChange={(e) => updateAt(idx, { startDate: e.target.value })}
                />
                <EditorInput
                  label="End Year / Expected"
                  placeholder="End Year / Expected (e.g. 2024)"
                  value={edu.endDate || ''}
                  onChange={(e) => updateAt(idx, { endDate: e.target.value })}
                />
                <EditorInput
                  label="Grade Type"
                  placeholder="Grade Type (CGPA / GPA / %)"
                  value={edu.gradeType || ''}
                  onChange={(e) => updateAt(idx, { gradeType: e.target.value })}
                />
                <EditorInput
                  label="Score / Grade"
                  placeholder="Score (e.g. 8.9 / 10)"
                  value={edu.gradeValue || ''}
                  onChange={(e) => updateAt(idx, { gradeValue: e.target.value })}
                />
              </div>
              <EditorInput
                label="Relevant Coursework"
                placeholder="Relevant Coursework (optional)"
                value={edu.coursework || ''}
                onChange={(e) => updateAt(idx, { coursework: e.target.value })}
              />
            </ReorderableItemCard>
          ))}
        </div>
      )}
    </div>
  );
}
