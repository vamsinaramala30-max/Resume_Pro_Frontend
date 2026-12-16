import { Plus, Trash2 } from 'lucide-react';
import {
  EditorInput,
  EditorSelect,
  ReorderableItemCard,
} from '../SectionFormControls.jsx';
import {
  makeId,
  newAchievementItem,
  newLanguageItem,
} from '../../../lib/resume/schemaV2.js';
import { useTouchDevice } from '../../../lib/hooks/useTouchDevice.js';

export default function ExtrasSection({
  achievements = [],
  languages = [],
  customSections = [],
  onChangeAchievements,
  onChangeLanguages,
  onChangeCustomSections,
  onAddCustomSection,
  onRemoveCustomSection,
  onMoveItem,
}) {
  const isTouch = useTouchDevice();

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-bold text-foreground">Achievements, Languages &amp; Custom Sections</h2>
        <p className="text-xs text-muted mt-0.5">
          Highlight awards, spoken languages, publications, volunteering, or bespoke resume blocks.
        </p>
      </div>

      {/* Achievements */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Achievements &amp; Awards
          </h3>
          <button
            type="button"
            onClick={() => onChangeAchievements([...achievements, newAchievementItem()], true)}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-primary-text hover:bg-surface-hover transition"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Achievement
          </button>
        </div>

        {achievements.length === 0 ? (
          <p className="text-xs text-muted rounded-xl border border-dashed border-border p-4">
            Add hackathon wins, scholarships, patents, or measurable recognitions.
          </p>
        ) : (
          <div className="space-y-3">
            {achievements.map((ach, idx) => (
              <ReorderableItemCard
                key={ach.id || idx}
                index={idx}
                total={achievements.length}
                title={ach.title || `Achievement #${idx + 1}`}
                subtitle={[ach.issuer, ach.date].filter(Boolean).join(' • ')}
                isTouch={isTouch}
                onMoveUp={() => onMoveItem('achievements', idx, -1)}
                onMoveDown={() => onMoveItem('achievements', idx, 1)}
                onRemove={() =>
                  onChangeAchievements(
                    achievements.filter((_, i) => i !== idx),
                    true
                  )
                }
                removeLabel={`Delete achievement ${ach.title || idx + 1}`}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <EditorInput
                    label="Achievement Title"
                    placeholder="Achievement Title"
                    value={ach.title || ''}
                    onChange={(e) => {
                      const next = [...achievements];
                      next[idx] = { ...ach, title: e.target.value };
                      onChangeAchievements(next);
                    }}
                  />
                  <EditorInput
                    label="Organization / Issuer"
                    placeholder="Organization / Issuer"
                    value={ach.issuer || ''}
                    onChange={(e) => {
                      const next = [...achievements];
                      next[idx] = { ...ach, issuer: e.target.value };
                      onChangeAchievements(next);
                    }}
                  />
                  <EditorInput
                    label="Year / Date"
                    placeholder="Year"
                    value={ach.date || ''}
                    onChange={(e) => {
                      const next = [...achievements];
                      next[idx] = { ...ach, date: e.target.value };
                      onChangeAchievements(next);
                    }}
                  />
                </div>
                <EditorInput
                  label="Details / Outcome"
                  placeholder="Details / Outcome"
                  value={ach.description || ''}
                  onChange={(e) => {
                    const next = [...achievements];
                    next[idx] = { ...ach, description: e.target.value };
                    onChangeAchievements(next);
                  }}
                />
              </ReorderableItemCard>
            ))}
          </div>
        )}
      </section>

      {/* Languages */}
      <section className="space-y-3 pt-4 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Languages
          </h3>
          <button
            type="button"
            onClick={() => onChangeLanguages([...languages, newLanguageItem()], true)}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-primary-text hover:bg-surface-hover transition"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Language
          </button>
        </div>

        {languages.length === 0 ? (
          <p className="text-xs text-muted rounded-xl border border-dashed border-border p-4">
            List spoken or working languages along with your proficiency level.
          </p>
        ) : (
          <div className="space-y-3">
            {languages.map((lang, idx) => (
              <ReorderableItemCard
                key={lang.id || idx}
                index={idx}
                total={languages.length}
                title={lang.language || `Language #${idx + 1}`}
                subtitle={lang.proficiency || ''}
                isTouch={isTouch}
                onMoveUp={() => onMoveItem('languages', idx, -1)}
                onMoveDown={() => onMoveItem('languages', idx, 1)}
                onRemove={() =>
                  onChangeLanguages(
                    languages.filter((_, i) => i !== idx),
                    true
                  )
                }
                removeLabel={`Delete language ${lang.language || idx + 1}`}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <EditorInput
                    label="Language"
                    placeholder="Language (e.g. English)"
                    value={lang.language || ''}
                    onChange={(e) => {
                      const next = [...languages];
                      next[idx] = { ...lang, language: e.target.value };
                      onChangeLanguages(next);
                    }}
                  />
                  <EditorInput
                    label="Proficiency"
                    placeholder="Proficiency (e.g. Native / Fluent)"
                    value={lang.proficiency || ''}
                    onChange={(e) => {
                      const next = [...languages];
                      next[idx] = { ...lang, proficiency: e.target.value };
                      onChangeLanguages(next);
                    }}
                  />
                </div>
              </ReorderableItemCard>
            ))}
          </div>
        )}
      </section>

      {/* Custom Sections */}
      <section className="space-y-3 pt-4 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Custom Sections
          </h3>
          <button
            type="button"
            onClick={onAddCustomSection}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-primary-text hover:bg-surface-hover transition"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Custom Section
          </button>
        </div>

        {customSections.length === 0 ? (
          <p className="text-xs text-muted rounded-xl border border-dashed border-border p-4">
            Create custom blocks like Volunteering, Publications, Speaking, or Patents.
          </p>
        ) : (
          <div className="space-y-4">
            {customSections.map((sec, sIdx) => (
              <ReorderableItemCard
                key={sec.id || sIdx}
                index={sIdx}
                total={customSections.length}
                title={sec.title || `Custom Section #${sIdx + 1}`}
                subtitle={`${(sec.items || []).length} item${(sec.items || []).length === 1 ? '' : 's'} • ${sec.layout || 'entries'}`}
                isTouch={isTouch}
                onMoveUp={() => onMoveItem('customSections', sIdx, -1)}
                onMoveDown={() => onMoveItem('customSections', sIdx, 1)}
                onRemove={() => onRemoveCustomSection(sec.id)}
                removeLabel={`Remove custom section ${sec.title || sIdx + 1}`}
                headerExtra={
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...customSections];
                      next[sIdx] = {
                        ...sec,
                        items: [
                          ...(sec.items || []),
                          { id: makeId(), title: '', subtitle: '', date: '', description: '', bullets: [] },
                        ],
                      };
                      onChangeCustomSections(next, true);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-bold text-primary-text hover:bg-surface-hover transition"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" /> Add Item
                  </button>
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-3">
                  <EditorInput
                    label="Section Title"
                    value={sec.title || ''}
                    onChange={(e) => {
                      const next = [...customSections];
                      next[sIdx] = { ...sec, title: e.target.value };
                      onChangeCustomSections(next);
                    }}
                  />
                  <EditorSelect
                    label="Display Style"
                    value={sec.layout || 'entries'}
                    onChange={(e) => {
                      const next = [...customSections];
                      next[sIdx] = { ...sec, layout: e.target.value };
                      onChangeCustomSections(next, true);
                    }}
                  >
                    <option value="entries">Entries</option>
                    <option value="list">Bullets</option>
                    <option value="tags">Tags</option>
                  </EditorSelect>
                </div>

                <div className="space-y-3">
                  {(sec.items || []).map((item, iIdx) => (
                    <div
                      key={item.id || iIdx}
                      className="rounded-xl border border-border bg-card p-3 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <EditorInput
                          label="Title / Label"
                          placeholder="Title / Label"
                          value={item.title || ''}
                          onChange={(e) => {
                            const next = [...customSections];
                            const items = [...sec.items];
                            items[iIdx] = { ...item, title: e.target.value };
                            next[sIdx] = { ...sec, items };
                            onChangeCustomSections(next);
                          }}
                        />
                        <EditorInput
                          label="Subtitle / Org"
                          placeholder="Subtitle / Org"
                          value={item.subtitle || ''}
                          onChange={(e) => {
                            const next = [...customSections];
                            const items = [...sec.items];
                            items[iIdx] = { ...item, subtitle: e.target.value };
                            next[sIdx] = { ...sec, items };
                            onChangeCustomSections(next);
                          }}
                        />
                        <EditorInput
                          label="Date"
                          placeholder="Date"
                          value={item.date || ''}
                          onChange={(e) => {
                            const next = [...customSections];
                            const items = [...sec.items];
                            items[iIdx] = { ...item, date: e.target.value };
                            next[sIdx] = { ...sec, items };
                            onChangeCustomSections(next);
                          }}
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                        <EditorInput
                          label="Description"
                          placeholder="Description"
                          containerClassName="flex-1"
                          value={item.description || ''}
                          onChange={(e) => {
                            const next = [...customSections];
                            const items = [...sec.items];
                            items[iIdx] = { ...item, description: e.target.value };
                            next[sIdx] = { ...sec, items };
                            onChangeCustomSections(next);
                          }}
                        />
                        {(sec.items || []).length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...customSections];
                              next[sIdx] = {
                                ...sec,
                                items: sec.items.filter((_, i) => i !== iIdx),
                              };
                              onChangeCustomSections(next, true);
                            }}
                            aria-label="Remove item"
                            className="inline-flex h-11 w-full sm:w-11 items-center justify-center rounded-xl border border-border bg-surface-elevated text-error hover:bg-error/10 transition shrink-0"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            <span className="sm:hidden ml-1.5 text-xs font-semibold">Remove Item</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </ReorderableItemCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
