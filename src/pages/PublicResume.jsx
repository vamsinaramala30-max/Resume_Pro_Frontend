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
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width;
      if (width) {
        setScale(Math.min(1, Math.max(0.32, (width - 16) / pagePx)));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [resume, pageDims.widthMm]);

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
        <div className="max-w-md w-full rounded-3xl border border-border bg-card p-8 text-center shadow-card space-y-4">
          <FileX className="h-12 w-12 text-muted mx-auto" />
          <h1 className="text-xl font-black text-foreground">Resume Not Available</h1>
          <p className="text-sm text-muted">{error || 'This resume link is invalid or no longer public.'}</p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 transition"
          >
            <Sparkles className="h-4 w-4" /> Build Your Own Resume
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pb-16 space-y-6">
      <div className="print-hide rounded-2xl border border-border bg-card p-4 shadow-card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-black text-foreground">{resume.title || 'Shared Resume'}</h1>
          <p className="text-xs text-muted">Read-only public view • Built with Resume PRO</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={handleExportDocx}
            disabled={docxBusy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-60"
          >
            {docxBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5 text-primary" />}
            DOCX
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={pdfBusy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-60"
          >
            {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            {pdfBusy ? 'Generating...' : 'Download PDF'}
          </button>
          <Link
            to="/builder"
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-bold text-primary hover:bg-primary/20 transition"
          >
            <Sparkles className="h-3.5 w-3.5" /> Create Yours
          </Link>
        </div>
      </div>

      <div ref={containerRef} className="rounded-2xl border border-border bg-surface-elevated p-4 flex justify-center overflow-hidden">
        <div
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
      </div>
    </div>
  );
}
