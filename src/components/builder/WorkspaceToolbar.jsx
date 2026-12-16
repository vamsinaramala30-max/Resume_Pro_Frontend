import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CloudOff,
  Copy,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileUp,
  History,
  Loader2,
  Maximize2,
  MoreHorizontal,
  Printer,
  Redo2,
  Save,
  Share2,
  Undo2,
  UserCheck,
} from 'lucide-react';
import AIQuotaBadge from '../ai/AIQuotaBadge.jsx';
import { getScoreColor } from '../../lib/atsScore.js';
import { isPremiumUser } from '../../lib/premium.js';

export default function WorkspaceToolbar({
  title,
  onTitleChange,
  syncState,
  savedLabel,
  resumeId,
  onRetryCloudSave,
  ats,
  token,
  aiQuota,
  onRefreshAiQuota,
  mobilePane,
  onMobilePaneChange,
  undo,
  redo,
  canUndo,
  canRedo,
  onOpenImport,
  onOpenCareerProfile,
  onSaveCloud,
  onDuplicate,
  duplicating,
  onOpenHistory,
  onOpenShare,
  shareMeta,
  onPrint,
  onExportPdf,
  pdfBusy,
  onExportDocx,
  docxBusy,
  user,
  onOpenFullscreenPreview,
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const onPointerDown = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  const syncBadgeClass =
    syncState === 'error'
      ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400'
      : syncState === 'saving' || syncState === 'dirty'
        ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
        : syncState === 'saved'
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
          : 'border-border bg-surface-elevated text-muted';

  const scoreColor = getScoreColor(ats.total);

  const runMoreAction = (fn) => {
    setMoreOpen(false);
    fn?.();
  };

  return (
    <div className="print-hide mb-5 sm:mb-6 rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-card space-y-3">
      {/* Row 1: Title + Status Pills */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Untitled Resume"
            aria-label="Resume title"
            className="min-w-0 flex-1 basis-[200px] bg-transparent text-base sm:text-lg font-bold text-foreground outline-none border-b border-transparent focus:border-primary px-1 py-1.5"
          />

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border ${syncBadgeClass}`}
            >
              {syncState === 'saving' ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Saving...
                </>
              ) : syncState === 'dirty' ? (
                'Unsaved changes'
              ) : syncState === 'saved' ? (
                <>
                  <Check className="h-3 w-3" aria-hidden="true" /> {savedLabel ? `Saved ${savedLabel}` : 'Saved to cloud'}
                </>
              ) : syncState === 'error' ? (
                <>
                  <CloudOff className="h-3 w-3" aria-hidden="true" /> Cloud save failed
                </>
              ) : savedLabel ? (
                `Saved locally ${savedLabel}`
              ) : (
                'Draft stored locally'
              )}
            </span>

            {syncState === 'error' && resumeId && (
              <button
                type="button"
                onClick={onRetryCloudSave}
                className="text-xs font-bold text-primary-text hover:underline px-1.5 py-1"
              >
                Retry
              </button>
            )}

            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-bold text-foreground"
              aria-label={`ATS score ${ats.total} percent, grade ${ats.grade}`}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: scoreColor }}
                aria-hidden="true"
              />
              ATS {ats.total}% ({ats.grade})
            </span>

            {token && (
              <AIQuotaBadge
                usage={aiQuota.usage}
                available={aiQuota.available}
                loading={aiQuota.loading}
                error={aiQuota.error}
                onRefresh={onRefreshAiQuota}
                compact
              />
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Responsive Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70">
        {/* Mobile/Tablet Edit vs Preview Segmented Control */}
        <div className="flex items-center gap-1.5 lg:hidden">
          <div
            role="group"
            aria-label="Workspace view mode"
            className="inline-flex rounded-xl border border-border bg-surface-elevated p-0.5"
          >
            <button
              type="button"
              onClick={() => onMobilePaneChange('editor')}
              aria-pressed={mobilePane === 'editor'}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition ${
                mobilePane === 'editor'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" /> Edit
            </button>
            <button
              type="button"
              onClick={() => onMobilePaneChange('preview')}
              aria-pressed={mobilePane === 'preview'}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition ${
                mobilePane === 'preview'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenFullscreenPreview}
            aria-label="Open full-screen preview"
            title="Full-screen preview"
            className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-border bg-surface-elevated text-foreground hover:bg-surface-hover transition"
          >
            <Maximize2 className="h-4 w-4 text-primary-text" aria-hidden="true" />
          </button>
        </div>

        {/* Desktop & Mobile Core Actions */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 ml-auto">
          <div className="inline-flex rounded-xl border border-border bg-surface-elevated p-0.5">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              title="Undo (Ctrl/Cmd + Z)"
              aria-label="Undo"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-foreground hover:bg-surface-hover disabled:opacity-35 transition"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              title="Redo (Ctrl/Cmd + Shift + Z)"
              aria-label="Redo"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-foreground hover:bg-surface-hover disabled:opacity-35 transition"
            >
              <Redo2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={onSaveCloud}
            disabled={syncState === 'saving'}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 sm:px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition disabled:opacity-60"
          >
            {syncState === 'saving' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
            )}
            <span>{resumeId && isPremiumUser(user) ? 'Save Snapshot' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={onExportPdf}
            disabled={pdfBusy}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-3.5 sm:px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95 transition disabled:opacity-60"
          >
            {pdfBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>PDF</span>
          </button>

          {/* Desktop Extended Buttons (visible >= xl) */}
          <div className="hidden xl:flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
              title="Import existing PDF or DOCX resume"
            >
              <FileUp className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
              Import
            </button>

            {token && (
              <button
                type="button"
                onClick={onOpenCareerProfile}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
                title="Pull verified details from your Career Profile"
              >
                <UserCheck className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                From Profile
              </button>
            )}

            <button
              type="button"
              onClick={onDuplicate}
              disabled={duplicating}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition disabled:opacity-50"
              title="Duplicate resume"
            >
              {duplicating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
              )}
              Duplicate
            </button>

            {resumeId && token && (
              <>
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
                >
                  <History className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                  History
                </button>
                <button
                  type="button"
                  onClick={onOpenShare}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    shareMeta?.isPublic
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'border-border bg-surface-elevated text-foreground hover:bg-surface-hover'
                  }`}
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {shareMeta?.isPublic ? 'Shared' : 'Share'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onExportDocx}
              disabled={docxBusy}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition disabled:opacity-60"
            >
              {docxBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileDown className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
              )}
              DOCX
            </button>

            <button
              type="button"
              onClick={onPrint}
              aria-label="Print resume"
              title="Print"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
            >
              <Printer className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
              Print
            </button>

            <button
              type="button"
              onClick={onOpenFullscreenPreview}
              aria-label="Full-screen preview"
              title="Full-screen preview"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
            >
              <Maximize2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
            </button>
          </div>

          {/* Overflow Menu (< xl) */}
          <div className="relative xl:hidden" ref={moreRef}>
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              aria-label="More resume actions"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-border bg-surface-elevated px-2.5 sm:px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">More</span>
            </button>

            {moreOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card shadow-card-hover p-1.5 z-50 space-y-0.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runMoreAction(onOpenImport)}
                  className="w-full min-h-[40px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-hover transition"
                >
                  <FileUp className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                  Import PDF / DOCX
                </button>

                {token && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => runMoreAction(onOpenCareerProfile)}
                    className="w-full min-h-[40px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-hover transition"
                  >
                    <UserCheck className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                    Import from Career Profile
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runMoreAction(onDuplicate)}
                  disabled={duplicating}
                  className="w-full min-h-[40px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-hover transition disabled:opacity-50"
                >
                  <Copy className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                  {duplicating ? 'Duplicating...' : 'Duplicate Resume'}
                </button>

                {resumeId && token && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMoreAction(onOpenHistory)}
                      className="w-full min-h-[40px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-hover transition"
                    >
                      <History className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                      Version History
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMoreAction(onOpenShare)}
                      className="w-full min-h-[40px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-hover transition"
                    >
                      <Share2 className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                      {shareMeta?.isPublic ? 'Sharing Settings (Public)' : 'Share Resume'}
                    </button>
                  </>
                )}

                <div className="my-1 border-t border-border/70" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runMoreAction(onExportDocx)}
                  disabled={docxBusy}
                  className="w-full min-h-[40px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-hover transition disabled:opacity-50"
                >
                  <FileDown className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                  {docxBusy ? 'Exporting DOCX...' : 'Export Word (.docx)'}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runMoreAction(onPrint)}
                  className="w-full min-h-[40px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-hover transition"
                >
                  <Printer className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                  Print Sheet
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runMoreAction(onOpenFullscreenPreview)}
                  className="w-full min-h-[40px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-hover transition"
                >
                  <Maximize2 className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                  Full-Screen Preview
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
