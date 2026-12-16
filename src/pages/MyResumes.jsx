import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Crown, FileText, Trash2, Edit, Calendar, Plus, Copy, Search,
  Pencil, Star, FileUp, ArrowUpDown,
} from 'lucide-react';
import { Button, Card, Modal, Input, ErrorState } from '../components/ui/index.jsx';
import {
  SegmentedTabs,
  StaggerGrid,
  StaggerItem,
  SpatialTiltSurface,
  RegistrationCorners,
} from '../components/ui/MotionPrimitives.jsx';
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
import { apiGetAssessmentGate } from '../lib/apiAssessment.js';
import AssessmentGateNotice from '../components/assessments/AssessmentGateNotice.jsx';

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
  const [gate, setGate] = useState(null);

  const loadResumes = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [data, gateRes] = await Promise.all([
        apiGetMyResumes({ token }),
        apiGetAssessmentGate().catch(() => null),
      ]);
      setResumes(Array.isArray(data) ? data : []);
      if (gateRes) setGate(gateRes);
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

  const handleCreateNewResume = () => {
    if (gate && !gate.unlocked) {
      addToast(
        'error',
        'Skill Assessment Required',
        gate.message || 'Complete Career Onboarding and pass your required skill assessment before creating your first resume.',
      );
      navigate(gate.redirectTo || (gate.onboardingCompleted ? '/skills' : '/skills/onboarding'));
      return;
    }
    navigate('/builder', { state: { fresh: true } });
  };

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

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
            <div className="text-primary-text font-mono text-xs flex items-center gap-1.5 mb-1.5">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Document Vault
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-normal text-foreground tracking-tight">My Resumes</h1>
            <div className="flex flex-wrap items-center gap-3 mt-1.5">
              <p className="text-muted text-sm leading-relaxed">
                Manage, rename, duplicate, and organize your cloud-synchronized resumes.
              </p>
              <span className="inline-flex items-center rounded-md border border-border bg-surface px-2.5 py-0.5 text-xs font-mono text-muted tabular-nums">
                {maxFreeResumes ? `${resumes.length} / ${maxFreeResumes} Free Resumes` : `${resumes.length} Resumes · Pro`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => navigate('/career/documents')}
              className="flex-1 sm:flex-none min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-border bg-card hover:bg-surface-hover text-foreground px-3.5 sm:px-4 py-2 font-medium text-xs sm:text-sm transition-colors"
            >
              Folders &amp; Docs
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="flex-1 sm:flex-none min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-border bg-card hover:bg-surface-hover text-foreground px-3.5 sm:px-4 py-2 font-medium text-xs sm:text-sm transition-colors whitespace-nowrap"
            >
              <FileUp className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
              Import PDF / DOCX
            </button>
            <button
              type="button"
              onClick={handleCreateNewResume}
              className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground px-5 py-2 font-medium text-sm transition-colors"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              Create New Resume
            </button>
          </div>
        </div>

        {gate && (!gate.unlocked || (gate.pendingSkills?.length || 0) > 0 || (gate.failedSkills?.length || 0) > 0) && (
          <div className="mb-6">
            <AssessmentGateNotice gate={gate} variant="banner" showPendingWhenUnlocked />
          </div>
        )}

        {resumes.length > 0 && (
          <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search resumes"
                placeholder="Search by title, name, role, or template..."
                className="w-full min-h-[44px] rounded-xl border border-border bg-card pl-10 pr-4 py-2.5 text-base sm:text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SegmentedTabs
                ariaLabel="Filter resumes"
                value={filterBy}
                onChange={setFilterBy}
                tabs={[
                  { id: 'all', label: 'All' },
                  { id: 'master', label: 'Master' },
                  { id: 'free', label: 'Standard' },
                  { id: 'pro', label: 'Pro' },
                ]}
              />

              <div className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs">
                <ArrowUpDown className="h-3.5 w-3.5 text-primary-text shrink-0" aria-hidden="true" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort resumes"
                  className="bg-transparent font-medium text-base sm:text-xs text-foreground outline-none cursor-pointer"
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
              <div key={i} className="rounded-2xl border border-border bg-card p-5 animate-pulse h-48" />
            ))}
          </div>
        ) : error ? (
          <ErrorState
            title="Unable to load resumes"
            message={error}
            onRetry={loadResumes}
          />
        ) : filtered.length === 0 ? (
          <Card className="bg-card border-border p-10 text-center rounded-2xl">
            <FileText className="h-12 w-12 text-muted mx-auto mb-3" />
            <h3 className="text-lg font-medium text-foreground mb-2">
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
                  className="rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground"
                >
                  Clear Filters
                </button>
              )}
              <Button onClick={handleCreateNewResume}>Open Builder</Button>
            </div>
          </Card>
        ) : (
          (() => {
            const renderAtsRing = (score) => {
              const clamped = Math.max(0, Math.min(100, Number(score) || 0));
              const radius = 15;
              const circumference = 2 * Math.PI * radius;
              const offset = circumference - (clamped / 100) * circumference;
              const strokeColor = getScoreColor(clamped);
              return (
                <div className="inline-flex items-center gap-2">
                  <svg className="h-9 w-9 -rotate-90 shrink-0" viewBox="0 0 38 38" aria-hidden="true">
                    <circle
                      cx="19"
                      cy="19"
                      r={radius}
                      fill="none"
                      stroke="var(--border)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="19"
                      cy="19"
                      r={radius}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={offset}
                    />
                  </svg>
                  <span className="font-mono text-xs font-medium tabular-nums text-foreground">
                    {clamped}%
                  </span>
                </div>
              );
            };

            const renderActionRow = (resume, compact = true) => (
              <div className={`flex gap-2 ${compact ? 'mt-5 pt-4 border-t border-border' : ''}`}>
                <button
                  type="button"
                  onClick={() => handleEdit(resume)}
                  className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium py-2 px-4 hover:bg-primary-hover transition-colors cursor-pointer"
                >
                  <Edit className="h-3.5 w-3.5" aria-hidden="true" /> Edit in Studio
                </button>
                <button
                  type="button"
                  onClick={() => handleDuplicate(resume)}
                  disabled={busyId === resume.id}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center gap-1 rounded-lg bg-surface border border-border text-xs font-medium text-foreground px-3 py-2 hover:bg-surface-hover transition-colors disabled:opacity-50 cursor-pointer"
                  title="Duplicate"
                  aria-label={`Duplicate ${resume.title || 'resume'}`}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(resume)}
                  disabled={busyId === resume.id}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center gap-1 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs font-medium text-rose-700 dark:text-rose-400 px-3 py-2 hover:bg-rose-500/20 transition-colors disabled:opacity-50 cursor-pointer"
                  title="Delete"
                  aria-label={`Delete ${resume.title || 'resume'}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );

            const [leadResume, ...restResumes] = filtered;
            const leadScore = leadResume
              ? leadResume.atsScore || (leadResume.payload ? calculateATSScore(leadResume.payload).total : 0)
              : 0;
            const expCount = Array.isArray(leadResume?.payload?.experience) ? leadResume.payload.experience.length : null;
            const eduCount = Array.isArray(leadResume?.payload?.education) ? leadResume.payload.education.length : null;
            const skillCount = Array.isArray(leadResume?.payload?.skills) ? leadResume.payload.skills.length : null;

            return (
              <div className="space-y-8">
                {leadResume && (
                  <SpatialTiltSurface maxTilt={1.2}>
                    <div className="relative rounded-2xl border border-border border-t-4 border-t-primary bg-card p-6 sm:p-7 shadow-card-hover grid gap-6 lg:grid-cols-12 items-center overflow-hidden">
                      <RegistrationCorners className="hidden sm:block" />
                      <div className="lg:col-span-7 space-y-4 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] uppercase tracking-wider text-primary-text">
                            {leadResume.isMaster ? 'Pinned Master Dossier' : 'Lead Resume Draft'}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                              leadResume.premium
                                ? 'bg-primary/10 text-primary-text border border-primary/25'
                                : 'bg-surface text-muted border border-border'
                            }`}
                          >
                            {leadResume.premium ? <><Crown className="h-2.5 w-2.5" /> Pro</> : 'Standard'}
                          </span>
                          <span className="inline-flex items-center rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-muted uppercase">
                            {leadResume.templateId || 'ats'}
                          </span>
                        </div>

                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h2 className="font-display text-2xl sm:text-3xl font-normal text-foreground truncate">
                              {leadResume.title || 'Untitled Resume'}
                            </h2>
                            {leadResume.payload?.basics?.fullName && (
                              <p className="text-sm text-muted truncate mt-1">
                                {leadResume.payload.basics.fullName}
                                {leadResume.payload.basics.headline ? ` · ${leadResume.payload.basics.headline}` : ''}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleMaster(leadResume)}
                              disabled={busyId === leadResume.id}
                              title={leadResume.isMaster ? 'Unpin Master Resume' : 'Mark as Master Resume'}
                              aria-label={leadResume.isMaster ? 'Unpin master resume' : 'Mark as master resume'}
                              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                                leadResume.isMaster
                                  ? 'text-primary-text bg-primary/10'
                                  : 'text-muted hover:text-foreground hover:bg-surface-hover'
                              }`}
                            >
                              <Star className={`h-4 w-4 ${leadResume.isMaster ? 'fill-primary' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openRenameModal(leadResume)}
                              title="Rename resume"
                              aria-label={`Rename ${leadResume.title || 'resume'}`}
                              className="p-2 text-muted hover:text-primary-text hover:bg-surface-hover rounded-lg cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3 border-t border-border pt-3.5 font-mono text-xs">
                          <div>
                            <span className="block text-[10px] text-muted">Experience</span>
                            <span className="text-foreground font-medium tabular-nums">
                              {expCount !== null ? `${expCount} roles` : 'Synced'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-muted">Education</span>
                            <span className="text-foreground font-medium tabular-nums">
                              {eduCount !== null ? `${eduCount} entries` : 'Synced'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-muted">Skill Groups</span>
                            <span className="text-foreground font-medium tabular-nums">
                              {skillCount !== null ? `${skillCount} sets` : 'Synced'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="lg:col-span-5 rounded-xl border border-border bg-surface/75 p-4 sm:p-5 space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <span className="font-mono text-[10px] uppercase tracking-wider text-muted block">
                              ATS Readiness
                            </span>
                            <span className="text-xs text-muted flex items-center gap-1.5 mt-1 font-mono tabular-nums">
                              <Calendar className="h-3.5 w-3.5" />
                              {new Date(leadResume.updatedAt || leadResume.createdAt || Date.now()).toLocaleDateString()}
                            </span>
                          </div>
                          {renderAtsRing(leadScore)}
                        </div>
                        {renderActionRow(leadResume, false)}
                      </div>
                    </div>
                  </SpatialTiltSurface>
                )}

                {restResumes.length > 0 && (
                  <StaggerGrid stagger={0.045} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {restResumes.map((resume) => {
                      const score = resume.atsScore || (resume.payload ? calculateATSScore(resume.payload).total : 0);
                      return (
                        <StaggerItem key={resume.id} className="h-full">
                          <SpatialTiltSurface maxTilt={1.5} className="h-full">
                            <div className="h-full rounded-2xl border border-border bg-card p-5 flex flex-col justify-between shadow-card hover:border-primary/45 transition-colors min-h-[215px]">
                              <div>
                                <div className="flex justify-between items-start gap-2 mb-3">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                        resume.premium
                                          ? 'bg-primary/10 text-primary-text border border-primary/25'
                                          : 'bg-surface text-muted border border-border'
                                      }`}
                                    >
                                      {resume.premium ? <><Crown className="h-2.5 w-2.5" /> Pro</> : 'Standard'}
                                    </span>
                                    <span className="inline-flex items-center rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-muted uppercase">
                                      {resume.templateId || 'ats'}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleMaster(resume)}
                                      disabled={busyId === resume.id}
                                      title={resume.isMaster ? 'Unpin Master Resume' : 'Mark as Master Resume'}
                                      aria-label={resume.isMaster ? 'Unpin master resume' : 'Mark as master resume'}
                                      className={`p-1 rounded-md transition-colors cursor-pointer ${
                                        resume.isMaster
                                          ? 'text-primary-text bg-primary/10'
                                          : 'text-muted hover:text-foreground'
                                      }`}
                                    >
                                      <Star className={`h-3.5 w-3.5 ${resume.isMaster ? 'fill-primary' : ''}`} />
                                    </button>
                                    {renderAtsRing(score)}
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                  <h3 className="text-base font-medium text-foreground truncate mb-0.5">
                                    {resume.title || 'Untitled Resume'}
                                  </h3>
                                  <button
                                    type="button"
                                    onClick={() => openRenameModal(resume)}
                                    title="Rename resume"
                                    aria-label={`Rename ${resume.title || 'resume'}`}
                                    className="p-1 text-muted hover:text-primary-text rounded-md shrink-0 cursor-pointer"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                {resume.payload?.basics?.fullName && (
                                  <p className="text-xs text-foreground/80 truncate">
                                    {resume.payload.basics.fullName}
                                    {resume.payload.basics.headline ? ` • ${resume.payload.basics.headline}` : ''}
                                  </p>
                                )}
                                <p className="text-xs text-muted flex items-center gap-1.5 mt-1 font-mono tabular-nums">
                                  <Calendar className="h-3.5 w-3.5" />
                                  Updated {new Date(resume.updatedAt || resume.createdAt || Date.now()).toLocaleDateString()}
                                </p>
                              </div>

                              {renderActionRow(resume, true)}
                            </div>
                          </SpatialTiltSurface>
                        </StaggerItem>
                      );
                    })}
                  </StaggerGrid>
                )}
              </div>
            );
          })()
        )}
      </div>

      {/* Rename Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Resume"
        description="Update the display title for this resume."
        size="sm"
      >
        <form onSubmit={executeRename} className="space-y-4">
          <Input
            type="text"
            autoFocus
            maxLength={200}
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            placeholder="Resume title"
            aria-label="Resume title"
          />
          <div className="flex justify-end gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRenameTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={busyId === renameTarget?.id}
            >
              Save Name
            </Button>
          </div>
        </form>
      </Modal>

      {/* Accessible Delete Confirmation Dialog */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete Resume?"
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={executeDelete}
              isLoading={busyId === confirmDelete?.id}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          Are you sure you want to delete{' '}
          <strong className="text-foreground">{confirmDelete?.title || 'Untitled Resume'}</strong>?
        </p>
      </Modal>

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
