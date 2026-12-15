import { useEffect, useState } from 'react';
import { Share2, Copy, RefreshCw, ExternalLink, Loader2, X, Globe, Lock } from 'lucide-react';
import { apiUpdateResumeShare } from '../../lib/apiResume.js';
import { useToasts } from '../../lib/toastStore.js';

export default function ShareResumeModal({
  open,
  onClose,
  resumeId,
  token,
  isPublic,
  shareSlug,
  onShareUpdated,
}) {
  const { addToast } = useToasts();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const shareUrl = shareSlug ? `${window.location.origin}/r/${shareSlug}` : '';

  const handleToggle = async (nextPublic) => {
    if (!resumeId || !token) return;
    setBusy(true);
    try {
      const res = await apiUpdateResumeShare({ token, id: resumeId, isPublic: nextPublic });
      onShareUpdated?.({ isPublic: res.isPublic, shareSlug: res.shareSlug });
      addToast(
        'success',
        res.isPublic ? 'Public Link Enabled' : 'Public Link Disabled',
        res.isPublic ? 'Anyone with the link can view this resume.' : 'This resume is now private.'
      );
    } catch (err) {
      addToast('error', 'Share Update Failed', err?.message || 'Unable to update share settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerate = async () => {
    if (!resumeId || !token) return;
    setBusy(true);
    try {
      const res = await apiUpdateResumeShare({
        token,
        id: resumeId,
        isPublic: true,
        regenerateSlug: true,
      });
      onShareUpdated?.({ isPublic: res.isPublic, shareSlug: res.shareSlug });
      addToast('success', 'Link Regenerated', 'Previous public link has been invalidated.');
    } catch (err) {
      addToast('error', 'Regenerate Failed', err?.message || 'Unable to regenerate link.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      addToast('success', 'Copied', 'Public resume link copied to clipboard.');
    } catch {
      addToast('error', 'Copy Failed', 'Please copy the URL manually.');
    }
  };

  return (
    <div className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Share Resume">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <Share2 className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-lg font-black text-foreground">Share Resume</h2>
              <p className="text-xs text-muted">Control read-only public link access.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-elevated transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface-elevated p-4">
            <div className="flex items-center gap-3">
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${isPublic ? 'bg-emerald-500/15 text-emerald-500' : 'bg-card text-muted border border-border'}`}>
                {isPublic ? <Globe className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              </div>
              <div>
                <div className="text-sm font-bold text-foreground">
                  {isPublic ? 'Public Link Active' : 'Private Resume'}
                </div>
                <div className="text-xs text-muted">
                  {isPublic ? 'Read-only access for anyone with this link.' : 'Only you can view or edit this resume.'}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleToggle(!isPublic)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition disabled:opacity-50 ${
                isPublic
                  ? 'border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'
                  : 'bg-primary text-primary-foreground hover:brightness-110'
              }`}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : isPublic ? 'Disable Link' : 'Enable Link'}
            </button>
          </div>

          {isPublic && shareUrl ? (
            <div className="space-y-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted">
                Public Read-Only URL
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                  className="flex-1 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground font-mono outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 shrink-0"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open public view
                </a>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRegenerate}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-muted hover:text-foreground disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Regenerate Link
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
