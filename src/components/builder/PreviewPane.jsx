import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Maximize2,
  Printer,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import ResumePrintable from '../resume/ResumePrintable.jsx';
import { Modal } from '../ui/Modal.jsx';
import { MM_TO_PX } from '../../lib/resumeConfig.js';

function formatDateRange(start, end) {
  const s = String(start || '').trim();
  const e = String(end || '').trim();
  if (s && e) return `${s} – ${e}`;
  return s || e || '';
}

function MobileReaderView({ data }) {
  const basics = data?.basics || {};
  const summaryText = data?.summary?.content || '';
  const experience = Array.isArray(data?.experience) ? data.experience : [];
  const projects = Array.isArray(data?.projects) ? data.projects : [];
  const education = Array.isArray(data?.education) ? data.education : [];
  const skills = Array.isArray(data?.skills) ? data.skills : [];
  const certifications = Array.isArray(data?.certifications) ? data.certifications : [];
  const achievements = Array.isArray(data?.achievements) ? data.achievements : [];
  const languages = Array.isArray(data?.languages) ? data.languages : [];
  const customSections = Array.isArray(data?.customSections) ? data.customSections : [];

  const hidden = new Set(data?.meta?.hiddenSections || []);
  const contacts = [basics.email, basics.phone, basics.location, basics.linkedin, basics.github, basics.website].filter(Boolean);

  return (
    <div className="rounded-xl border border-border bg-white text-slate-900 p-4 sm:p-5 space-y-5 shadow-sm">
      <header className="border-b border-slate-200 pb-3.5 space-y-1">
        <h3 className="text-xl font-extrabold tracking-tight text-slate-900 break-words">
          {basics.fullName || 'Your Name'}
        </h3>
        {basics.headline && (
          <p className="text-sm font-semibold text-slate-700 break-words">{basics.headline}</p>
        )}
        {contacts.length > 0 && (
          <p className="text-xs text-slate-600 leading-relaxed break-words">
            {contacts.join(' • ')}
          </p>
        )}
      </header>

      {!hidden.has('summary') && summaryText.trim() && (
        <section className="space-y-1.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Summary</h4>
          <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-line">{summaryText}</p>
        </section>
      )}

      {!hidden.has('experience') && experience.length > 0 && (
        <section className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Experience</h4>
          {experience.map((exp, idx) => (
            <div key={exp.id || idx} className="space-y-1 border-l-2 border-slate-200 pl-3">
              <div className="text-sm font-bold text-slate-900">
                {exp.role || 'Role'}{exp.company ? ` — ${exp.company}` : ''}
              </div>
              <div className="text-xs text-slate-500">
                {formatDateRange(exp.startDate, exp.current ? 'Present' : exp.endDate)}
                {exp.location ? ` • ${exp.location}` : ''}
              </div>
              {exp.summary && <p className="text-xs text-slate-700">{exp.summary}</p>}
              {Array.isArray(exp.bullets) && exp.bullets.filter(Boolean).length > 0 && (
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-800">
                  {exp.bullets.filter(Boolean).map((b, bIdx) => (
                    <li key={bIdx}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}

      {!hidden.has('projects') && projects.length > 0 && (
        <section className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Projects</h4>
          {projects.map((p, idx) => (
            <div key={p.id || idx} className="space-y-1 border-l-2 border-slate-200 pl-3">
              <div className="text-sm font-bold text-slate-900">{p.name || 'Project'}</div>
              {p.description && <p className="text-xs text-slate-700">{p.description}</p>}
              {Array.isArray(p.techStack) && p.techStack.length > 0 && (
                <p className="text-[11px] font-medium text-slate-600">
                  Stack: {p.techStack.join(', ')}
                </p>
              )}
            </div>
          ))}
        </section>
      )}

      {!hidden.has('education') && education.length > 0 && (
        <section className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Education</h4>
          {education.map((edu, idx) => (
            <div key={edu.id || idx} className="space-y-0.5">
              <div className="text-sm font-bold text-slate-900">
                {[edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ') || 'Degree'}
              </div>
              <div className="text-xs text-slate-600">
                {edu.institution}
                {edu.endDate ? ` (${edu.endDate})` : ''}
                {edu.gradeValue ? ` • ${edu.gradeType || 'Grade'}: ${edu.gradeValue}` : ''}
              </div>
            </div>
          ))}
        </section>
      )}

      {!hidden.has('skills') && skills.some((g) => (g.items || []).length > 0) && (
        <section className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Skills</h4>
          {skills
            .filter((g) => (g.items || []).length > 0)
            .map((g, idx) => (
              <div key={g.id || idx} className="text-xs text-slate-800 leading-relaxed">
                <span className="font-bold text-slate-900">{g.category}: </span>
                <span>{g.items.join(', ')}</span>
              </div>
            ))}
        </section>
      )}

      {!hidden.has('certifications') && certifications.length > 0 && (
        <section className="space-y-1.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Certifications</h4>
          {certifications.map((c, idx) => (
            <div key={c.id || idx} className="text-xs text-slate-800">
              <span className="font-bold text-slate-900">{c.name}</span>
              {c.issuer ? ` — ${c.issuer}` : ''}
              {c.issueDate ? ` (${c.issueDate})` : ''}
            </div>
          ))}
        </section>
      )}

      {!hidden.has('achievements') && achievements.length > 0 && (
        <section className="space-y-1.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Achievements</h4>
          {achievements.map((a, idx) => (
            <div key={a.id || idx} className="text-xs text-slate-800">
              <span className="font-bold text-slate-900">{a.title}</span>
              {a.issuer ? ` — ${a.issuer}` : ''}
              {a.date ? ` (${a.date})` : ''}
            </div>
          ))}
        </section>
      )}

      {!hidden.has('languages') && languages.length > 0 && (
        <section className="space-y-1">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Languages</h4>
          <p className="text-xs text-slate-800">
            {languages.map((l) => `${l.language}${l.proficiency ? ` (${l.proficiency})` : ''}`).join(' • ')}
          </p>
        </section>
      )}

      {customSections.map((sec) => {
        if (hidden.has(`custom:${sec.id}`) || !(sec.items || []).length) return null;
        return (
          <section key={sec.id} className="space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">{sec.title}</h4>
            {sec.items.map((item, idx) => (
              <div key={item.id || idx} className="text-xs text-slate-800">
                <span className="font-bold text-slate-900">{item.title}</span>
                {item.subtitle ? ` — ${item.subtitle}` : ''}
                {item.description ? `: ${item.description}` : ''}
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

function useContainerFitScale(ref, pageWidthPx, isActive) {
  const [fitScale, setFitScale] = useState(0.5);

  useEffect(() => {
    if (!isActive) return undefined;
    const node = ref.current;
    if (!node || !pageWidthPx) return undefined;

    const update = () => {
      const innerWidth = node.clientWidth;
      if (innerWidth > 0) {
        const available = Math.max(180, innerWidth - 20);
        const computed = Math.min(1, Math.max(0.22, available / pageWidthPx));
        setFitScale(computed);
      }
    };

    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, [ref, pageWidthPx, isActive]);

  return fitScale;
}

export default function PreviewPane({
  data,
  templateId,
  pageDims,
  pageCount,
  onPageCountChange,
  mobilePane,
  fullscreenOpen,
  onOpenFullscreen,
  onCloseFullscreen,
  onExportPdf,
  pdfBusy,
  onPrint,
}) {
  const viewportRef = useRef(null);
  const fullViewportRef = useRef(null);

  const [zoomMode, setZoomMode] = useState('fit'); // 'fit' | '0.75' | '1' | number
  const [fullZoomMode, setFullZoomMode] = useState('fit');
  const [viewMode, setViewMode] = useState('sheet'); // 'sheet' | 'reader'

  const pageWidthPx = pageDims.widthMm * MM_TO_PX;
  const pageHeightPx = pageDims.heightMm * MM_TO_PX;

  const fitScale = useContainerFitScale(viewportRef, pageWidthPx, mobilePane);
  const fullFitScale = useContainerFitScale(fullViewportRef, pageWidthPx, fullscreenOpen);

  const activeScale = useMemo(() => {
    if (zoomMode === 'fit') return fitScale;
    const parsed = Number(zoomMode);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fitScale;
  }, [zoomMode, fitScale]);

  const activeFullScale = useMemo(() => {
    if (fullZoomMode === 'fit') return fullFitScale;
    const parsed = Number(fullZoomMode);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fullFitScale;
  }, [fullZoomMode, fullFitScale]);

  const stepZoom = (currentScale, setter, delta) => {
    const next = Math.min(1.25, Math.max(0.25, Math.round((currentScale + delta) * 20) / 20));
    setter(String(next));
  };

  return (
    <>
      <div
        className={`${mobilePane === 'editor' ? 'hidden lg:block' : 'block'} lg:sticky lg:top-24 min-w-0`}
      >
        <div className="print-hide mb-2.5 flex items-center justify-between gap-2 flex-wrap px-0.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Live {pageDims.shortLabel} • {pageCount} page{pageCount === 1 ? '' : 's'}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Print Sheet vs Mobile Reader Switch */}
            <div
              role="group"
              aria-label="Preview format"
              className="inline-flex rounded-lg border border-border bg-card p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                onClick={() => setViewMode('sheet')}
                aria-pressed={viewMode === 'sheet'}
                className={`min-h-[30px] rounded-md px-2 py-0.5 inline-flex items-center gap-1 transition ${
                  viewMode === 'sheet'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                <FileText className="h-3 w-3" aria-hidden="true" /> Sheet
              </button>
              <button
                type="button"
                onClick={() => setViewMode('reader')}
                aria-pressed={viewMode === 'reader'}
                className={`min-h-[30px] rounded-md px-2 py-0.5 inline-flex items-center gap-1 transition ${
                  viewMode === 'reader'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                <BookOpen className="h-3 w-3" aria-hidden="true" /> Reader
              </button>
            </div>

            {viewMode === 'sheet' && (
              <div className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => stepZoom(activeScale, setZoomMode, -0.1)}
                  aria-label="Zoom out preview"
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-foreground hover:bg-surface-hover transition"
                >
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {[
                  { id: 'fit', label: `Fit (${Math.round(fitScale * 100)}%)` },
                  { id: '0.75', label: '75%' },
                  { id: '1', label: '100%' },
                ].map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setZoomMode(z.id)}
                    className={`min-h-[28px] rounded-md px-2 py-0.5 transition ${
                      zoomMode === z.id
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => stepZoom(activeScale, setZoomMode, 0.1)}
                  aria-label="Zoom in preview"
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-foreground hover:bg-surface-hover transition"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenFullscreen}
              aria-label="Expand preview modal"
              title="Dedicated Full Preview"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted hover:text-foreground hover:bg-surface-hover transition"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Container: block container + mx-auto wrapper ensures left edge is never clipped when zoomed > container */}
        <div
          ref={viewportRef}
          className="rounded-2xl border border-border bg-surface-elevated atelier-dot-grid p-2.5 sm:p-3 overflow-auto max-h-[75dvh] lg:max-h-[82vh]"
        >
          {viewMode === 'reader' ? (
            <>
              <div className="print-hide">
                <MobileReaderView data={data} />
              </div>
              <div className="hidden print:block">
                <ResumePrintable
                  data={data}
                  templateId={templateId}
                  onPageCountChange={onPageCountChange}
                />
              </div>
            </>
          ) : (
            <div
              className="mx-auto"
              style={{
                width: `${pageWidthPx * activeScale}px`,
                minHeight: `${pageCount * pageHeightPx * activeScale}px`,
              }}
            >
              <div
                style={{
                  transform: `scale(${activeScale})`,
                  transformOrigin: 'top left',
                  width: `${pageDims.widthMm}mm`,
                }}
              >
                <ResumePrintable
                  data={data}
                  templateId={templateId}
                  onPageCountChange={onPageCountChange}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Full-Screen Preview Mode */}
      <Modal
        open={fullscreenOpen}
        onClose={onCloseFullscreen}
        size="full"
        title={`Document Preview (${pageDims.shortLabel} • ${pageCount} page${pageCount === 1 ? '' : 's'})`}
        description="Inspect exact typography, margins, page breaks, or export directly."
        bodyClassName="flex-1 overflow-hidden flex flex-col gap-3"
        footer={
          <>
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
            >
              <Printer className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" /> Print
            </button>
            <button
              type="button"
              onClick={onExportPdf}
              disabled={pdfBusy}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95 transition disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {pdfBusy ? 'Exporting PDF...' : 'Download PDF'}
            </button>
          </>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-border bg-surface-elevated p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('sheet')}
              className={`min-h-[34px] rounded-md px-3 py-1 transition ${
                viewMode === 'sheet'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              Print Sheet
            </button>
            <button
              type="button"
              onClick={() => setViewMode('reader')}
              className={`min-h-[34px] rounded-md px-3 py-1 transition ${
                viewMode === 'reader'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              Mobile Reader
            </button>
          </div>

          {viewMode === 'sheet' && (
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => stepZoom(activeFullScale, setFullZoomMode, -0.1)}
                aria-label="Zoom out full preview"
                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted hover:text-foreground transition"
              >
                <ZoomOut className="h-4 w-4" aria-hidden="true" />
              </button>
              {[
                { id: 'fit', label: `Fit (${Math.round(fullFitScale * 100)}%)` },
                { id: '0.75', label: '75%' },
                { id: '1', label: '100%' },
              ].map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setFullZoomMode(z.id)}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 transition ${
                    fullZoomMode === z.id
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  {z.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => stepZoom(activeFullScale, setFullZoomMode, 0.1)}
                aria-label="Zoom in full preview"
                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted hover:text-foreground transition"
              >
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div
          ref={fullViewportRef}
          className="flex-1 rounded-2xl border border-border bg-surface-elevated p-3 sm:p-5 overflow-auto"
        >
          {viewMode === 'reader' ? (
            <div className="max-w-2xl mx-auto">
              <MobileReaderView data={data} />
            </div>
          ) : (
            <div
              className="mx-auto"
              style={{
                width: `${pageWidthPx * activeFullScale}px`,
                minHeight: `${pageCount * pageHeightPx * activeFullScale}px`,
              }}
            >
              <div
                style={{
                  transform: `scale(${activeFullScale})`,
                  transformOrigin: 'top left',
                  width: `${pageDims.widthMm}mm`,
                }}
              >
                <ResumePrintable data={data} templateId={templateId} elementId="" />
              </div>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
