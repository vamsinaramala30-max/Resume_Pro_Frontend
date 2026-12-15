import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Crown, FileText, Trash2, Edit, Calendar, Plus, Copy, Search,
  Pencil, Star, FileUp, ArrowUpDown, RefreshCw, X,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import ImportResumeModal from '../components/resume/ImportResumeModal.jsx';
import { useAuth } from '../lib/authStore.js';
import { useToasts } from '../lib/toastStore.js';
import {
  apiGetMyResumes,
  apiDeleteResume,
  apiDuplicateResume,
  apiUpdateResume,
} from '../lib/apiResume.js';
import { calculateATSScore, getScoreColor } from '../lib/atsScore.js';
import { isPremiumUser } from '../lib/premium.js';

export default function MyResumes() {
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const { addToast } = useToasts();
  const isPro = isPremiumUser(user);
  const maxFreeResumes = user?.entitlements?.maxResumes ?? (isPro ? null : 3);

  const [resumes, setResumes] = useState([]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('updated'); // 'updated' | 'title' | 'ats'
  const [filterBy, setFilterBy] = useState('all'); // 'all' | 'master' | 'free' | 'pro'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  const loadResumes = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiGetMyResumes({ token });
      setResumes(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401) {
        navigate('/auth');
      } else {
        setError(err.message || 'Failed to load resumes.');
      }
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setConfirmDelete(null);
        setRenameTarget(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleEdit = (resume) => {
    navigate(`/builder/${resume.id}`);
  };

  const handleDuplicate = async (resume) => {
    setBusyId(resume.id);
    try {
      const res = await apiDuplicateResume({ token, id: resume.id });
      if (res?.resume) {
        setResumes((prev) => [res.resume, ...prev]);
        addToast('success', 'Duplicated', 'Created a copy of your resume.');
      }
    } catch (err) {
      addToast('error', 'Duplicate Failed', err?.message || 'Unable to clone resume.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleMaster = async (resume) => {
    setBusyId(resume.id);
    try {
      const nextMaster = !resume.isMaster;
      const res = await apiUpdateResume({
        token,
        id: resume.id,
        isMaster: nextMaster,
      });
      if (res?.resume) {
        setResumes((prev) => prev.map((r) => (r.id === resume.id ? res.resume : r)));
        addToast(
          'success',
          nextMaster ? 'Marked as Master' : 'Removed Master Tag',
          nextMaster ? `"${resume.title || 'Resume'}" is pinned as a master resume.` : 'Updated resume organization.'
        );
      }
    } catch (err) {
      addToast('error', 'Update Failed', err?.message || 'Unable to update master status.');
    } finally {
      setBusyId(null);
    }
  };

  const openRenameModal = (resume) => {
    setRenameTarget(resume);
    setRenameValue(resume.title || 'Untitled Resume');
  };

  const executeRename = async (e) => {
    e.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      addToast('error', 'Title Required', 'Please enter a valid resume name.');
      return;
    }
    setBusyId(renameTarget.id);
    try {
      const res = await apiUpdateResume({
        token,
        id: renameTarget.id,
        title: trimmed,
      });
      if (res?.resume) {
        setResumes((prev) => prev.map((r) => (r.id === renameTarget.id ? res.resume : r)));
        addToast('success', 'Renamed', `Updated title to "${trimmed}".`);
      }
      setRenameTarget(null);
    } catch (err) {
      addToast('error', 'Rename Failed', err?.message || 'Could not rename resume.');
    } finally {
      setBusyId(null);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await apiDeleteResume({ token, id: confirmDelete.id });
      setResumes((prev) => prev.filter((r) => r.id !== confirmDelete.id));
      addToast('success', 'Deleted', 'Resume removed from your vault.');
      setConfirmDelete(null);
    } catch (err) {
      addToast('error', 'Delete Failed', err?.message || 'Failed to delete resume.');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = resumes.filter((r) => {
      if (filterBy === 'master' && !r.isMaster) return false;
      if (filterBy === 'pro' && !r.premium) return false;
      if (filterBy === 'free' && r.premium) return false;
      if (!q) return true;
      return (
        (r.title || '').toLowerCase().includes(q) ||
        (r.payload?.basics?.fullName || '').toLowerCase().includes(q) ||
        (r.payload?.basics?.headline || '').toLowerCase().includes(q) ||
        (r.templateId || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      // Pin master resumes first when sorting by updated
      if (sortBy === 'updated') {
        if (Boolean(a.isMaster) !== Boolean(b.isMaster)) return a.isMaster ? -1 : 1;
        return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
      }
      if (sortBy === 'title') {
        return (a.title || 'Untitled').localeCompare(b.title || 'Untitled');
      }
      if (sortBy === 'ats') {
        const sa = a.atsScore || (a.payload ? calculateATSScore(a.payload).total : 0);
        const sb = b.atsScore || (b.payload ? calculateATSScore(b.payload).total : 0);
        return sb - sa;
      }
      return 0;
    });
  }, [resumes, search, sortBy, filterBy]);

  return (
    <div className="w-full min-h-[70vh] py-6 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
          <div>
            <div className="text-primary font-black text-sm uppercase tracking-wider flex items-center gap-2 mb-2">
              <FileText className="h-4 w-4" />
              Document Vault
            </div>
            <h1 className="text-4xl font-black text-foreground tracking-tight">My Resumes</h1>
            <div className="flex flex-wrap items-center gap-3 mt-1.5">
              <p className="text-muted text-sm leading-relaxed">
                Manage, rename, duplicate, and organize your cloud-synchronized resumes.
              </p>
              <span className="inline-flex items-center rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[11px] font-bold text-muted">
                {maxFreeResumes ? `${resumes.length} / ${maxFreeResumes} Free Resumes` : `${resumes.length} Resumes • Unlimited Pro`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/career/documents')}
              className="flex items-center gap-2 rounded-xl border border-border bg-card hover:bg-surface-hover text-foreground px-4 py-3 font-bold text-sm transition-all"
            >
              Folders &amp; Docs
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-border bg-card hover:bg-surface-hover text-foreground px-4 py-3 font-bold text-sm transition-all"
            >
              <FileUp className="h-4 w-4 text-primary" />
              Import PDF / DOCX
            </button>
            <button
              type="button"
              onClick={() => navigate('/builder', { state: { fresh: true } })}
              className="flex items-center gap-2 rounded-xl bg-primary hover:brightness-110 text-primary-foreground px-5 py-3 font-bold text-sm transition-all shadow-lg"
            >
              <Plus className="h-4 w-4" />
              Create New Resume
            </button>
          </div>
        </div>

        {resumes.length > 0 && (
          <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search resumes"
                placeholder="Search by title, name, role, or template..."
                className="w-full rounded-xl border border-border bg-card pl-10 pr-4 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-border bg-card p-1 text-xs font-bold">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'master', label: 'Master' },
                  { id: 'free', label: 'Standard' },
                  { id: 'pro', label: 'PRO' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterBy(f.id)}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      filterBy === f.id ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-foreground'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs">
                <ArrowUpDown className="h-3.5 w-3.5 text-primary" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort resumes"
                  className="bg-transparent font-bold text-foreground outline-none cursor-pointer"
                >
                  <option value="updated">Recently Updated</option>
                  <option value="title">Title (A–Z)</option>
                  <option value="ats">Highest ATS Score</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-3xl border border-border bg-card p-5 animate-pulse h-48" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-6 text-center text-rose-500 space-y-3">
            <p>{error}</p>
            <button
              type="button"
              onClick={loadResumes}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-card px-4 py-2 text-xs font-bold text-foreground"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <Card className="bg-card border-border p-10 text-center rounded-3xl">
            <FileText className="h-14 w-14 text-muted mx-auto mb-4" />
            <h3 className="text-xl font-bold text-foreground mb-2">
              {resumes.length === 0 ? 'No resumes saved yet' : 'No matching resumes'}
            </h3>
            <p className="text-muted text-sm max-w-md mx-auto mb-6">
              {resumes.length === 0
                ? 'Create a fresh resume in the Workspace Builder or import an existing PDF/DOCX.'
                : 'Try adjusting your search query or filter.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {resumes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setFilterBy('all');
                  }}
                  className="rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-bold text-foreground"
                >
                  Clear Filters
                </button>
              )}
              <Button onClick={() => navigate('/builder', { state: { fresh: true } })}>Open Builder</Button>
            </div>
          </Card>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((resume) => {
              const score = resume.atsScore || (resume.payload ? calculateATSScore(resume.payload).total : 0);
              return (
                <motion.div
                  key={resume.id}
                  whileHover={{ y: -4 }}
                  className="rounded-3xl border border-border bg-card p-5 flex flex-col justify-between shadow-card hover:border-primary/40 transition duration-200 min-h-[225px]"
                >
                  <div>
                    <div className="flex justify-between items-start gap-2 mb-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            resume.premium
                              ? 'bg-primary/10 text-primary border border-primary/20'
                              : 'bg-surface-elevated text-muted border border-border'
                          }`}
                        >
                          {resume.premium ? <><Crown className="h-2.5 w-2.5" /> PRO</> : 'Standard'}
                        </span>
                        <span className="inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 text-[10px] font-semibold text-muted uppercase">
                          {resume.templateId || 'ats'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleMaster(resume)}
                          disabled={busyId === resume.id}
                          title={resume.isMaster ? 'Unpin Master Resume' : 'Mark as Master Resume'}
                          aria-label={resume.isMaster ? 'Unpin master resume' : 'Mark as master resume'}
                          className={`p-1 rounded-full transition ${
                            resume.isMaster
                              ? 'text-amber-500 bg-amber-500/10'
                              : 'text-muted hover:text-foreground'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${resume.isMaster ? 'fill-amber-500' : ''}`} />
                        </button>
                        <div
                          className="text-xs font-bold px-2.5 py-0.5 rounded-full"
                          style={{ color: getScoreColor(score), backgroundColor: `${getScoreColor(score)}15` }}
                        >
                          {score}% ATS
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-black text-foreground truncate mb-1">
                        {resume.title || 'Untitled Resume'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => openRenameModal(resume)}
                        title="Rename resume"
                        aria-label={`Rename ${resume.title || 'resume'}`}
                        className="p-1 text-muted hover:text-primary rounded-lg shrink-0"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {resume.payload?.basics?.fullName && (
                      <p className="text-xs text-foreground/80 font-medium truncate">
                        {resume.payload.basics.fullName}
                        {resume.payload.basics.headline ? ` • ${resume.payload.basics.headline}` : ''}
                      </p>
                    )}
                    <p className="text-xs text-muted flex items-center gap-1.5 mt-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Updated {new Date(resume.updatedAt || resume.createdAt || Date.now()).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex gap-2 mt-6 pt-4 border-t border-border">
                    <button
                      type="button"
                      onClick={() => handleEdit(resume)}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold py-2.5 hover:brightness-110 transition"
                    >
                      <Edit className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(resume)}
                      disabled={busyId === resume.id}
                      className="flex items-center justify-center gap-1 rounded-xl bg-surface-elevated border border-border text-xs font-bold text-foreground px-3 py-2.5 hover:bg-surface-hover transition disabled:opacity-50"
                      title="Duplicate"
                      aria-label={`Duplicate ${resume.title || 'resume'}`}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(resume)}
                      disabled={busyId === resume.id}
                      className="flex items-center justify-center gap-1 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-500 px-3 py-2.5 hover:bg-rose-500/20 transition disabled:opacity-50"
                      title="Delete"
                      aria-label={`Delete ${resume.title || 'resume'}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Rename Modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Rename Resume"
        >
          <form
            onSubmit={executeRename}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">Rename Resume</h2>
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                aria-label="Close rename modal"
                className="p-1 text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              maxLength={200}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              placeholder="Resume title"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
            />
            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === renameTarget.id}
                className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-xs font-bold hover:brightness-110 disabled:opacity-50"
              >
                {busyId === renameTarget.id ? 'Saving...' : 'Save Name'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Accessible Delete Confirmation Dialog */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Delete Resume"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-foreground">Delete Resume?</h2>
            <p className="text-sm text-muted">
              Are you sure you want to delete{' '}
              <strong className="text-foreground">{confirmDelete.title || 'Untitled Resume'}</strong>?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDelete}
                disabled={busyId === confirmDelete.id}
                className="rounded-xl bg-rose-500 text-white px-4 py-2 text-xs font-bold hover:brightness-110 disabled:opacity-50"
              >
                {busyId === confirmDelete.id ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ImportResumeModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        token={token}
        onImported={(importedPayload, meta) => {
          const derivedTitle =
            importedPayload?.basics?.fullName
              ? `${importedPayload.basics.fullName}'s Resume`
              : meta?.fileName?.replace(/\.(pdf|docx)$/i, '') || 'Imported Resume';
          navigate('/builder', {
            state: {
              importedPayload,
              importedTitle: derivedTitle,
            },
          });
        }}
      />
    </div>
  );
}
