import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Upload, FileText, Loader2, X, CheckCircle2, AlertCircle, LogIn } from 'lucide-react';
import { apiImportResumeFile } from '../../lib/apiResume.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';

const MAX_BYTES = 5 * 1024 * 1024;

export default function ImportResumeModal({ open, onClose, onImported, token }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { token: storedToken } = useAuth();
  const effectiveToken = token || storedToken;
  const { addToast } = useToasts();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [fileName, setFileName] = useState('');

  useEffect(() => {
    if (!open) {
      setError('');
      setResult(null);
      setFileName('');
      setDragging(false);
      return;
    }
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const processFile = async (file) => {
    if (!file) return;
    if (!effectiveToken) {
      setError('Sign in required to upload and parse a resume file.');
      return;
    }
    setError('');
    setResult(null);
    const lower = (file.name || '').toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      setError('Unsupported file format. Please choose a .pdf or .docx resume.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File is too large. Maximum supported size is 5 MB.');
      return;
    }

    setFileName(file.name);
    setBusy(true);
    try {
      const res = await apiImportResumeFile({ file, token: effectiveToken });
      if (!res?.payload) {
        throw new Error('Could not extract resume content from this file.');
      }
      setResult(res);
    } catch (err) {
      setError(err?.message || 'Unable to parse this resume file.');
    } finally {
      setBusy(false);
    }
  };

  const handleApply = () => {
    if (!result?.payload) return;
    onImported?.(result.payload, {
      fileName,
      format: result.format,
      stats: result.stats,
    });
    addToast('success', 'Resume Imported', 'Extracted resume details are ready to edit.');
    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-[2600] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Import Existing Resume"
    >
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <Upload className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-lg font-black text-foreground">Import Resume</h2>
              <p className="text-xs text-muted">Extract editable sections from a PDF or DOCX resume.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-elevated"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {!effectiveToken ? (
            <div className="rounded-2xl border border-border bg-surface-elevated p-6 text-center space-y-3">
              <LogIn className="h-8 w-8 text-primary mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-foreground">Sign in required to import</p>
                <p className="text-xs text-muted">
                  Please sign in to upload and parse PDF or DOCX resumes securely.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  navigate('/auth', { state: { from: location.pathname } });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
              >
                <LogIn className="h-3.5 w-3.5" /> Sign In to Import
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer?.files?.[0];
              processFile(file);
            }}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${
              dragging ? 'border-primary bg-primary/10' : 'border-border bg-surface-elevated'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => {
                processFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {busy ? (
              <div className="space-y-2">
                <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
                <p className="text-sm font-bold text-foreground">Parsing {fileName}...</p>
                <p className="text-xs text-muted">Extracting contact details, experience, education, and skills</p>
              </div>
            ) : (
              <div className="space-y-3">
                <FileText className="h-9 w-9 text-primary mx-auto" />
                <div>
                  <p className="text-sm font-bold text-foreground">Drop your PDF or DOCX here</p>
                  <p className="text-xs text-muted mt-1">
                    Text-based PDFs and Word (.docx) files up to 5 MB. Scanned image-only PDFs are not supported.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
                >
                  <Upload className="h-3.5 w-3.5" /> Choose File
                </button>
              </div>
            )}
          </div>
          )}

          {error && (
            <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 flex items-start gap-2.5 text-xs text-rose-500">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Ready to Import ({result.format?.toUpperCase()})
              </div>
              <div className="text-xs text-foreground font-semibold">
                {result.payload?.basics?.fullName || fileName}
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] text-muted">
                <span>{result.stats?.experienceCount || 0} experience</span>
                <span>• {result.stats?.educationCount || 0} education</span>
                <span>• {result.stats?.projectCount || 0} projects</span>
                <span>• {result.stats?.skillCount || 0} skills</span>
                <span>• ATS {result.atsScore}%</span>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted hover:text-foreground"
                >
                  Choose Another
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground hover:brightness-110"
                >
                  Apply to Editor
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
