import { Check, Loader2, Plus, Wand2 } from 'lucide-react';
import { EditorInput, EditorTextarea, ReorderableItemCard } from '../SectionFormControls.jsx';
import TagInput from '../../resume/TagInput.jsx';
import { newProjectItem } from '../../../lib/resume/schemaV2.js';
import { isValidOptionalWebUrl } from '../../../lib/validators.js';
import { useTouchDevice } from '../../../lib/hooks/useTouchDevice.js';

export default function ProjectsSection({
  projects = [],
  onChange,
  onMoveItem,
  onReorder,
  aiBusyKey = '',
  onAiImproveProject,
}) {
  const isTouch = useTouchDevice();

  const updateAt = (idx, patch, immediate = false) => {
    const next = [...projects];
    next[idx] = { ...next[idx], ...patch };
    onChange(next, immediate);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-foreground">Projects</h2>
          <p className="text-xs text-muted mt-0.5">
            Showcase flagship software, research, or product builds with stack tags and links.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChange((prev) => [...prev, newProjectItem()], true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95 transition shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-foreground">No projects added yet</p>
          <p className="text-xs text-muted">
            Add open-source repositories, shipped apps, or side projects with measurable impact.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {projects.map((proj, idx) => {
            const liveError =
              proj.url && !isValidOptionalWebUrl(proj.url)
                ? 'Enter a valid live URL (https://...).'
                : '';
            const repoError =
              proj.repoUrl && !isValidOptionalWebUrl(proj.repoUrl)
                ? 'Enter a valid repository URL (https://...).'
                : '';

            return (
              <ReorderableItemCard
                key={proj.id || idx}
                index={idx}
                total={projects.length}
                title={proj.name || `Project #${idx + 1}`}
                subtitle={[proj.role, (proj.techStack || []).slice(0, 3).join(', ')]
                  .filter(Boolean)
                  .join(' • ')}
                isTouch={isTouch}
                onMoveUp={() => onMoveItem('projects', idx, -1)}
                onMoveDown={() => onMoveItem('projects', idx, 1)}
                onRemove={() =>
                  onChange(
                    projects.filter((_, i) => i !== idx),
                    true
                  )
                }
                removeLabel={`Delete project ${proj.name || idx + 1}`}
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
                        if (Number.isFinite(from)) onReorder('projects', from, idx);
                      }
                    : undefined
                }
                headerExtra={
                  <>
                    <button
                      type="button"
                      onClick={() => onAiImproveProject(idx, 'rewrite')}
                      disabled={Boolean(aiBusyKey)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-bold text-primary-text hover:bg-surface-hover disabled:opacity-50 transition"
                    >
                      {aiBusyKey === `proj-${idx}-rewrite` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Rewrite</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onAiImproveProject(idx, 'grammar')}
                      disabled={Boolean(aiBusyKey)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50 transition"
                    >
                      {aiBusyKey === `proj-${idx}-grammar` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Check className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                      )}
                      <span>Grammar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onAiImproveProject(idx, 'impact')}
                      disabled={Boolean(aiBusyKey)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50 transition"
                    >
                      <span>Impact</span>
                    </button>
                  </>
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <EditorInput
                    label="Project Name"
                    placeholder="Project Name"
                    value={proj.name || ''}
                    onChange={(e) => updateAt(idx, { name: e.target.value })}
                  />
                  <EditorInput
                    label="Your Role"
                    placeholder="Your Role (e.g. Lead Developer)"
                    value={proj.role || ''}
                    onChange={(e) => updateAt(idx, { role: e.target.value })}
                  />
                  <EditorInput
                    label="Live URL (Optional)"
                    placeholder="https://myproject.dev"
                    error={liveError}
                    value={proj.url || ''}
                    onChange={(e) => updateAt(idx, { url: e.target.value })}
                  />
                  <EditorInput
                    label="Repository URL (Optional)"
                    placeholder="https://github.com/user/repo"
                    error={repoError}
                    value={proj.repoUrl || ''}
                    onChange={(e) => updateAt(idx, { repoUrl: e.target.value })}
                  />
                  <EditorInput
                    label="Start Date (Optional)"
                    placeholder="e.g. Jan 2024"
                    value={proj.startDate || ''}
                    onChange={(e) => updateAt(idx, { startDate: e.target.value })}
                  />
                  <EditorInput
                    label="End Date (Optional)"
                    placeholder="e.g. Mar 2024"
                    value={proj.endDate || ''}
                    onChange={(e) => updateAt(idx, { endDate: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-bold uppercase tracking-wider text-muted">
                    Tech Stack
                  </span>
                  <TagInput
                    values={proj.techStack || []}
                    onChange={(tags) => updateAt(idx, { techStack: tags }, true)}
                    placeholder="Type technology (React, Node.js...) and press Enter"
                    ariaLabel={`Tech stack for ${proj.name || 'project'}`}
                  />
                </div>

                <EditorTextarea
                  label="Project Overview"
                  rows={2}
                  placeholder="Describe problem, solution, and quantifiable impact..."
                  value={proj.description || ''}
                  onChange={(e) => updateAt(idx, { description: e.target.value })}
                />

                <EditorTextarea
                  label="Bullet Highlights (One Per Line)"
                  rows={3}
                  placeholder="Optional bullet highlights (one per line)..."
                  value={(proj.bullets || []).join('\n')}
                  onChange={(e) => updateAt(idx, { bullets: e.target.value.split('\n') })}
                />
              </ReorderableItemCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
