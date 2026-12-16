import { lazy, Suspense } from 'react';
import { EditorSelect } from '../SectionFormControls.jsx';

const TemplateSelector = lazy(() => import('../../TemplateSelector.jsx'));

const ACCENT_SWATCHES = [
  '#1e3a8a',
  '#0f172a',
  '#c5a059',
  '#2563eb',
  '#6d28d9',
  '#d97706',
  '#059669',
  '#be123c',
];

export default function DesignSection({
  design = {},
  templateId = 'ats',
  savedTemplateId = null,
  pageSize = 'A4',
  onSelectTemplate,
  onUpdateDesign,
}) {
  const accentColor = design.accentColor || '#c5a059';
  const fontSizePt = design.fontSizePt || 10.5;
  const lineHeight = design.lineHeight || 1.45;
  const density = design.density || 'normal';
  const fontFamily = design.fontFamily || 'inter';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Template &amp; Typography</h2>
        <p className="text-xs text-muted mt-0.5">
          Choose an ATS-ready or executive layout and fine-tune typography, spacing, and color.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-36 rounded-2xl border border-border bg-surface-elevated animate-pulse"
              />
            ))}
          </div>
        }
      >
        <TemplateSelector
          template={templateId}
          setTemplate={onSelectTemplate}
          savedTemplateId={savedTemplateId}
        />
      </Suspense>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-border">
        <div className="space-y-1.5">
          <span className="block text-xs font-bold uppercase tracking-wider text-muted">
            Page Size
          </span>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Page Size">
            {[
              { id: 'A4', label: 'A4 (210×297mm)' },
              { id: 'LETTER', label: 'Letter (8.5×11in)' },
            ].map((sz) => (
              <button
                key={sz.id}
                type="button"
                aria-pressed={pageSize === sz.id}
                onClick={() => onUpdateDesign({ pageSize: sz.id }, true)}
                className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  pageSize === sz.id
                    ? 'border-primary bg-primary/15 text-primary-text'
                    : 'border-border bg-surface text-muted hover:text-foreground'
                }`}
              >
                {sz.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-bold uppercase tracking-wider text-muted">
            Spacing Density
          </span>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Spacing Density">
            {['compact', 'normal', 'spacious'].map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={density === d}
                onClick={() => onUpdateDesign({ density: d }, true)}
                className={`min-h-[42px] rounded-xl border px-2.5 py-2 text-xs font-bold capitalize transition ${
                  density === d
                    ? 'border-primary bg-primary/15 text-primary-text'
                    : 'border-border bg-surface text-muted hover:text-foreground'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <EditorSelect
          label="Font Family"
          value={fontFamily}
          onChange={(e) => onUpdateDesign({ fontFamily: e.target.value }, true)}
        >
          <option value="inter">Inter (Clean Sans)</option>
          <option value="jakarta">Plus Jakarta Sans</option>
          <option value="serif">Georgia (Executive Serif)</option>
          <option value="mono">JetBrains Mono (Technical)</option>
        </EditorSelect>

        <div className="space-y-1.5">
          <span className="block text-xs font-bold uppercase tracking-wider text-muted">
            Accent Color
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5">
              {ACCENT_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => onUpdateDesign({ accentColor: swatch }, true)}
                  aria-label={`Select color ${swatch}`}
                  aria-pressed={accentColor === swatch}
                  className={`h-8 w-8 rounded-full border-2 transition ${
                    accentColor === swatch
                      ? 'border-foreground scale-110 shadow-sm'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
            <input
              type="color"
              aria-label="Custom accent color"
              value={accentColor}
              onChange={(e) => onUpdateDesign({ accentColor: e.target.value })}
              className="h-9 w-11 rounded-lg bg-surface border border-border p-0.5 cursor-pointer shrink-0"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="design-font-size"
            className="block text-xs font-bold uppercase tracking-wider text-muted"
          >
            Base Font Size ({fontSizePt} pt)
          </label>
          <input
            id="design-font-size"
            type="range"
            min="9"
            max="12.5"
            step="0.5"
            value={fontSizePt}
            onChange={(e) => onUpdateDesign({ fontSizePt: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="design-line-height"
            className="block text-xs font-bold uppercase tracking-wider text-muted"
          >
            Line Height ({lineHeight})
          </label>
          <input
            id="design-line-height"
            type="range"
            min="1.2"
            max="1.75"
            step="0.05"
            value={lineHeight}
            onChange={(e) => onUpdateDesign({ lineHeight: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}
