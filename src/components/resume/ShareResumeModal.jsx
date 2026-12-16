import { useState } from 'react';
import { Share2, Copy, RefreshCw, ExternalLink, Loader2, Globe, Lock } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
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
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2.5">
          <Share2 className="h-5 w-5 text-primary-text shrink-0" aria-hidden="true" />
          <span>Share Resume</span>
        </span>
      }
      description="Control read-only public link access."
      size="md"
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border bg-surface-elevated p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                isPublic
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  : 'bg-card text-muted border border-border'
              }`}
            >
              {isPublic ? <Globe className="h-5 w-5" aria-hidden="true" /> : <Lock className="h-5 w-5" aria-hidden="true" />}
            </div>
            <div className="min-w-0">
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
            className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition disabled:opacity-50 shrink-0 ${
              isPublic
                ? 'border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400 hover:bg-rose-500/20'
                : 'bg-primary text-primary-foreground hover:brightness-110'
            }`}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : isPublic ? 'Disable Link' : 'Enable Link'}
          </button>
        </div>

        {isPublic && shareUrl ? (
          <div className="space-y-3">
            <label htmlFor="public-share-url" className="block text-[11px] font-semibold uppercase tracking-wider text-muted">
              Public Read-Only URL
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="public-share-url"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.target.select()}
                className="flex-1 min-w-0 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground font-mono outline-none min-h-[42px]"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 shrink-0"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold text-primary-text hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Open public view
              </a>

              <button
                type="button"
                disabled={busy}
                onClick={handleRegenerate}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-muted hover:text-foreground disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Regenerate Link
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
