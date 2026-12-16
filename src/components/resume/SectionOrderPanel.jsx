import { useState } from 'react';
import { GripVertical, ChevronUp, ChevronDown, Eye, EyeOff, RotateCcw } from 'lucide-react';
import { DEFAULT_SECTION_ORDER } from '../../lib/resume/schemaV2.js';
import { useTouchDevice } from '../../lib/hooks/useTouchDevice.js';

const SECTION_LABELS = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  projects: 'Projects',
  education: 'Education',
  skills: 'Skills',
  certifications: 'Certifications',
  achievements: 'Achievements & Awards',
  languages: 'Languages',
};

export default function SectionOrderPanel({
  sectionOrder = [],
  hiddenSections = [],
  customSections = [],
  onChangeOrder,
  onToggleHidden,
  onResetOrder,
}) {
  const isTouch = useTouchDevice();
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);

  const customMap = new Map((customSections || []).map((s) => [`custom:${s.id}`, s.title || 'Custom Section']));
  const hiddenSet = new Set(hiddenSections || []);

  // Ensure every standard & custom section is represented cleanly
  const allKeys = [...sectionOrder];
  for (const key of DEFAULT_SECTION_ORDER) {
    if (!allKeys.includes(key)) allKeys.push(key);
  }
  for (const sec of customSections || []) {
    const k = `custom:${sec.id}`;
    if (!allKeys.includes(k)) allKeys.push(k);
  }
  const cleanKeys = allKeys.filter((k) => !k.startsWith('custom:') || customMap.has(k));

  const moveIndex = (from, to) => {
    if (to < 0 || to >= cleanKeys.length || from === to) return;
    const next = [...cleanKeys];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChangeOrder?.(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-foreground">Section Order &amp; Visibility</h2>
          <p className="text-xs text-muted mt-0.5">
            {isTouch
              ? 'Use the Move Up / Move Down buttons to reorder sections and toggle visibility.'
              : 'Drag and drop sections (or use Move Up / Move Down buttons) to reorder how they appear in preview and exports.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onResetOrder}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" /> Reset Default
        </button>
      </div>

      <ul className="space-y-2.5" aria-label="Resume section order">
        {cleanKeys.map((key, idx) => {
          const label = key.startsWith('custom:')
            ? `${customMap.get(key)} (Custom)`
            : SECTION_LABELS[key] || key;
          const isHidden = hiddenSet.has(key);
          const isOver = !isTouch && overIndex === idx && dragIndex !== idx;

          return (
            <li
              key={key}
              draggable={!isTouch}
              onDragStart={
                isTouch
                  ? undefined
                  : (e) => {
                      setDragIndex(idx);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(idx));
                    }
              }
              onDragOver={
                isTouch
                  ? undefined
                  : (e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (overIndex !== idx) setOverIndex(idx);
                    }
              }
              onDragLeave={
                isTouch
                  ? undefined
                  : () => {
                      if (overIndex === idx) setOverIndex(null);
                    }
              }
              onDrop={
                isTouch
                  ? undefined
                  : (e) => {
                      e.preventDefault();
                      const from = dragIndex !== null ? dragIndex : Number(e.dataTransfer.getData('text/plain'));
                      if (Number.isInteger(from)) moveIndex(from, idx);
                      setDragIndex(null);
                      setOverIndex(null);
                    }
              }
              onDragEnd={
                isTouch
                  ? undefined
                  : () => {
                      setDragIndex(null);
                      setOverIndex(null);
                    }
              }
              className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-xl border px-3 sm:px-3.5 py-2.5 transition ${
                !isTouch ? 'cursor-grab active:cursor-grabbing' : ''
              } ${
                isOver
                  ? 'border-primary bg-primary/10'
                  : isHidden
                  ? 'border-border bg-surface-elevated/40 opacity-70'
                  : 'border-border bg-surface-elevated'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {!isTouch && <GripVertical className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />}
                <span className="text-xs font-bold text-muted w-5 shrink-0">{idx + 1}.</span>
                <span className="text-sm font-semibold text-foreground truncate">{label}</span>
              </div>

              <div className="flex items-center gap-1 shrink-0 ml-auto">
                <button
                  type="button"
                  onClick={() => moveIndex(idx, idx - 1)}
                  disabled={idx === 0}
                  aria-label={`Move ${label} up`}
                  title="Move up"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-card disabled:opacity-30 transition"
                >
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => moveIndex(idx, idx + 1)}
                  disabled={idx === cleanKeys.length - 1}
                  aria-label={`Move ${label} down`}
                  title="Move down"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-card disabled:opacity-30 transition"
                >
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleHidden?.(key)}
                  aria-label={isHidden ? `Show ${label}` : `Hide ${label}`}
                  aria-pressed={!isHidden}
                  title={isHidden ? 'Show section' : 'Hide section'}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold border transition ${
                    isHidden
                      ? 'border-border bg-card text-muted hover:text-foreground'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {isHidden ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{isHidden ? 'Hidden' : 'Visible'}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
