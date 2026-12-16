import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, Printer, Loader2, FileX, Sparkles, FileText } from 'lucide-react';
import ResumePrintable from '../components/resume/ResumePrintable.jsx';
import { apiGetPublicResume } from '../lib/apiResume.js';
import { MM_TO_PX, getPageDimensions } from '../lib/resumeConfig.js';
import { useSeo } from '../lib/seo.js';
import { useToasts } from '../lib/toastStore.js';

export default function PublicResume() {
  const { slug } = useParams();
  const { addToast } = useToasts();
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [docxBusy, setDocxBusy] = useState(false);

  const containerRef = useRef(null);
  const [scale, setScale] = useState(0.85);
  const [viewMode, setViewMode] = useState('sheet');

  useSeo({
    title: resume?.title ? `${resume.title} | Resume PRO` : 'Shared Resume | Resume PRO',
    description: 'View shared ATS-optimized resume on Resume PRO.',
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiGetPublicResume(slug)
      .then((res) => {
        if (active && res?.resume) setResume(res.resume);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'This shared resume is unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [slug]);

  const pageDims = getPageDimensions(resume?.payload?.meta?.design?.pageSize || 'A4');

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const pagePx = pageDims.widthMm * MM_TO_PX;
    const update = () => {
      const width = el.clientWidth;
      if (width) {
        setScale(Math.min(1, Math.max(0.22, (width - 20) / pagePx)));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [resume, pageDims.widthMm, viewMode]);

  const handleExportPdf = async () => {
    if (!resume) return;
    setPdfBusy(true);
    try {
      const { exportResumeToPdf } = await import('../lib/export/pdfExporter.js');
      await exportResumeToPdf(resume.payload, {
        title: resume.title,
        templateId: resume.templateId,
      });
    } catch (err) {
      addToast('error', 'PDF Export Failed', err?.message || 'Unable to generate PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExportDocx = async () => {
    if (!resume) return;
    setDocxBusy(true);
    try {
      const { exportResumeToDocx } = await import('../lib/export/docxExporter.js');
      await exportResumeToDocx(resume.payload, {
        title: resume.title,
        templateId: resume.templateId,
      });
    } catch (err) {
      addToast('error', 'DOCX Export Failed', err?.message || 'Unable to generate DOCX.');
    } finally {
      setDocxBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-3 text-muted">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <span>Loading shared resume...</span>
      </div>
    );
  }

  if (error || !resume) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-border bg-card p-8 text-center shadow-card space-y-4">
          <FileX className="h-12 w-12 text-muted mx-auto" />
          <h1 className="font-display text-2xl font-normal text-foreground">Resume Not Available</h1>
          <p className="text-sm text-muted">{error || 'This resume link is invalid or no longer public.'}</p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
          >
            <Sparkles className="h-4 w-4" /> Build Your Own Resume
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pb-16 space-y-6">
      <div className="print-hide rounded-xl border border-border bg-card p-4 shadow-card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-medium text-foreground">{resume.title || 'Shared Resume'}</h1>
          <p className="text-xs text-muted">Read-only public view • Built with Resume PRO</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'sheet' ? 'reader' : 'sheet'))}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
          >
            {viewMode === 'sheet' ? 'Mobile Reader' : 'Print Sheet'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print
          </button>
          <button
            type="button"
            onClick={handleExportDocx}
            disabled={docxBusy}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-hover disabled:opacity-60"
          >
            {docxBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <FileText className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />}
            DOCX
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={pdfBusy}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
          >
            {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Download className="h-3.5 w-3.5" aria-hidden="true" />}
            {pdfBusy ? 'Generating...' : 'Download PDF'}
          </button>
          <Link
            to="/builder"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-medium text-primary-text hover:bg-primary/20 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Create Yours
          </Link>
        </div>
      </div>

      <div ref={containerRef} className="rounded-xl border border-border bg-surface p-2.5 sm:p-4 overflow-auto">
        {viewMode === 'reader' ? (
          <>
            <div className="print-hide max-w-2xl mx-auto rounded-xl border border-border bg-white text-slate-900 p-4 sm:p-6 space-y-4">
              <h2 className="font-display text-2xl font-medium text-slate-900">{resume.payload?.basics?.fullName || resume.title || 'Shared Resume'}</h2>
              {resume.payload?.basics?.headline && <p className="text-sm font-semibold text-slate-700">{resume.payload.basics.headline}</p>}
              {resume.payload?.summary?.content && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Summary</h3>
                  <p className="text-sm text-slate-800 whitespace-pre-line">{resume.payload.summary.content}</p>
                </div>
              )}
              {(resume.payload?.experience || []).length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Experience</h3>
                  {resume.payload.experience.map((exp, idx) => (
                    <div key={exp.id || idx} className="border-l-2 border-slate-200 pl-3 space-y-1">
                      <div className="text-sm font-bold text-slate-900">{exp.role}{exp.company ? ` — ${exp.company}` : ''}</div>
                      {(exp.bullets || []).filter(Boolean).length > 0 && (
                        <ul className="list-disc pl-4 text-xs text-slate-700 space-y-0.5">
                          {exp.bullets.filter(Boolean).map((b, bIdx) => <li key={bIdx}>{b}</li>)}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="hidden print:block">
              <ResumePrintable data={resume.payload} templateId={resume.templateId} showPageBreaks={false} />
            </div>
          </>
        ) : (
          <div
            className="mx-auto"
            style={{
              width: `${pageDims.widthMm * MM_TO_PX * scale}px`,
              minHeight: `${pageDims.heightMm * MM_TO_PX * scale}px`,
            }}
          >
            <div
              style={{
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                width: `${pageDims.widthMm}mm`,
              }}
            >
              <ResumePrintable data={resume.payload} templateId={resume.templateId} showPageBreaks={false} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
