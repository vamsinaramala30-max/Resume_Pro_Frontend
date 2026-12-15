import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, RotateCcw, Plus, Loader2, Crown, X, Clock } from 'lucide-react';
import { apiGetResumeVersions, apiRestoreResumeVersion, apiUpdateResume } from '../../lib/apiResume.js';
import { useToasts } from '../../lib/toastStore.js';
import { isPremiumUser } from '../../lib/premium.js';

export default function VersionHistoryModal({
  open,
  onClose,
  resumeId,
  token,
  user,
  title,
  templateId,
  currentData,
  onRestored,
}) {
  const { addToast } = useToasts();
  const isPro = isPremiumUser(user);

  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmVersionId, setConfirmVersionId] = useState(null);
  const [restoringId, setRestoringId] = useState(null);

  const loadVersions = useCallback(async () => {
    if (!open || !resumeId || !token || !isPro) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiGetResumeVersions({ token, id: resumeId });
      setVersions(Array.isArray(res?.versions) ? res.versions : []);
    } catch (err) {
      setError(err?.message || 'Unable to load version history.');
    } finally {
      setLoading(false);
    }
  }, [open, resumeId, token, isPro]);

  useEffect(() => {
    if (open) {
      setConfirmVersionId(null);
      loadVersions();
    }
  }, [open, loadVersions]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCreateSnapshot = async (e) => {
    e.preventDefault();
    if (!resumeId || !token || !isPro) return;
    setCreating(true);
    try {
      await apiUpdateResume({
        token,
        id: resumeId,
        title,
        templateId,
        payload: currentData,
        createVersion: true,
        versionLabel: snapshotLabel.trim() || `Snapshot ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      });
      setSnapshotLabel('');
      addToast('success', 'Snapshot Saved', 'Version snapshot recorded.');
      await loadVersions();
    } catch (err) {
      addToast('error', 'Snapshot Failed', err?.message || 'Could not create snapshot.');
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (versionId) => {
    if (!resumeId || !token || !isPro) return;
    setRestoringId(versionId);
    try {
      const res = await apiRestoreResumeVersion({ token, id: resumeId, versionId });
      if (res?.resume) {
        onRestored?.(res.resume);
        addToast('success', 'Version Restored', 'Resume restored to selected snapshot. A backup of your previous state was saved.');
        onClose?.();
      }
    } catch (err) {
      addToast('error', 'Restore Failed', err?.message || 'Could not restore version.');
    } finally {
      setRestoringId(null);
      setConfirmVersionId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Resume Version History">
      <div className="w-full max-w-xl rounded-3xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-lg font-black text-foreground">Version History</h2>
              <p className="text-xs text-muted">Save named checkpoints and restore previous drafts.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close version history"
            className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-elevated transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {!isPro ? (
            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-6 text-center space-y-3">
              <Crown className="h-8 w-8 text-primary mx-auto" />
              <h3 className="text-base font-bold text-foreground">Pro Feature: Version Snapshots &amp; Restore</h3>
              <p className="text-xs text-muted max-w-md mx-auto">
                Upgrade to Resume PRO to view full version history, create labeled checkpoints before tailoring, and restore any prior version safely.
              </p>
              <Link
                to="/plans"
                onClick={onClose}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 transition"
              >
                <Crown className="h-3.5 w-3.5" /> Upgrade to PRO
              </Link>
            </div>
          ) : (
            <>
              <form onSubmit={handleCreateSnapshot} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={snapshotLabel}
                  onChange={(e) => setSnapshotLabel(e.target.value)}
                  maxLength={120}
                  placeholder="Optional label (e.g. Tailored for Stripe Backend)"
                  className="flex-1 rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-foreground outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50 shrink-0"
                >
                  {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  Save Snapshot
                </button>
              </form>

              {loading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading versions...
                </div>
              ) : error ? (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-500">
                  {error}
                </div>
              ) : versions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted">
                  No snapshots recorded yet. Save your first snapshot above.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {versions.map((v) => {
                    const isConfirming = confirmVersionId === v.id;
                    const namePreview = v.payload?.basics?.fullName || '';
                    const expCount = Array.isArray(v.payload?.experience) ? v.payload.experience.length : 0;
                    return (
                      <div
                        key={v.id}
                        className="rounded-2xl border border-border bg-surface-elevated p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center rounded-md bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
                              v{v.versionNumber}
                            </span>
                            <span className="text-sm font-bold text-foreground truncate">
                              {v.label || `Version ${v.versionNumber}`}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {v.createdAt ? new Date(v.createdAt).toLocaleString() : 'Unknown time'}
                            </span>
                            {namePreview ? <span>• {namePreview}</span> : null}
                            <span>• {expCount} role{expCount === 1 ? '' : 's'}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRestore(v.id)}
                                disabled={restoringId === v.id}
                                className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
                              >
                                {restoringId === v.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Confirm Restore'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmVersionId(null)}
                                className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted hover:text-foreground"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmVersionId(v.id)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground hover:border-primary/40 hover:text-primary transition"
                            >
                              <RotateCcw className="h-3.5 w-3.5" /> Restore
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
