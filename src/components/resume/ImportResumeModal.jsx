import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Upload, FileText, Loader2, CheckCircle2, AlertCircle, LogIn } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { apiImportResumeFile } from '../../lib/apiResume.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';
import { useTouchDevice } from '../../lib/hooks/useTouchDevice.js';

const MAX_BYTES = 5 * 1024 * 1024;

export default function ImportResumeModal({ open, onClose, onImported, token }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isTouch = useTouchDevice();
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
    }
  }, [open]);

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
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2.5">
          <Upload className="h-5 w-5 text-primary-text shrink-0" aria-hidden="true" />
          <span>Import Resume</span>
        </span>
      }
      description="Extract editable sections from a PDF or DOCX resume."
      size="md"
    >
      <div className="space-y-4">
        {!effectiveToken ? (
          <div className="rounded-2xl border border-border bg-surface-elevated p-5 sm:p-6 text-center space-y-3">
            <LogIn className="h-8 w-8 text-primary-text mx-auto" aria-hidden="true" />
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
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> Sign In to Import
            </button>
          </div>
        ) : (
          <div
            onDragOver={
              isTouch
                ? undefined
                : (e) => {
                    e.preventDefault();
                    setDragging(true);
                  }
            }
            onDragLeave={isTouch ? undefined : () => setDragging(false)}
            onDrop={
              isTouch
                ? undefined
                : (e) => {
                    e.preventDefault();
                    setDragging(false);
                    const file = e.dataTransfer?.files?.[0];
                    processFile(file);
                  }
            }
            className={`rounded-2xl border-2 border-dashed p-5 sm:p-8 text-center transition ${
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
                <Loader2 className="h-8 w-8 animate-spin text-primary-text mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-foreground break-words">Parsing {fileName}...</p>
                <p className="text-xs text-muted">Extracting contact details, experience, education, and skills</p>
              </div>
            ) : (
              <div className="space-y-3">
                <FileText className="h-9 w-9 text-primary-text mx-auto" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-foreground">
                    {isTouch ? 'Choose a PDF or DOCX file' : 'Drop your PDF or DOCX here'}
                  </p>
                  <p className="text-xs text-muted mt-1">
                    Text-based PDFs and Word (.docx) files up to 5 MB. Scanned image-only PDFs are not supported.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Choose File
                </button>
              </div>
            )}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-400">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Ready to Import ({result.format?.toUpperCase()})
            </div>
            <div className="text-xs text-foreground font-semibold break-words">
              {result.payload?.basics?.fullName || fileName}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] text-muted">
              <span>{result.stats?.experienceCount || 0} experience</span>
              <span>• {result.stats?.educationCount || 0} education</span>
              <span>• {result.stats?.projectCount || 0} projects</span>
              <span>• {result.stats?.skillCount || 0} skills</span>
              <span>• ATS {result.atsScore}%</span>
            </div>
            <div className="pt-2 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setResult(null)}
                className="min-h-[40px] rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-muted hover:text-foreground"
              >
                Choose Another
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
              >
                Apply to Editor
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
