import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Plus,
  Search,
  LayoutList,
  Columns3,
  MapPin,
  Calendar,
  Bell,
  Sparkles,
  CalendarClock,
  Pencil,
  Trash2,
  ExternalLink,
  Loader2,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { Modal } from '../../components/ui/Modal.jsx';
import { useTouchDevice } from '../../lib/hooks/useTouchDevice.js';
import CareerWorkspaceNav from '../../components/career/CareerWorkspaceNav.jsx';
import {
  apiListApplications,
  apiCreateApplication,
  apiUpdateApplication,
  apiUpdateApplicationStatus,
  apiDeleteApplication,
} from '../../lib/apiCareer.js';
import { apiGetMyResumes } from '../../lib/apiResume.js';
import { apiListCoverLetters } from '../../lib/api.js';
import { APPLICATION_STATUS_META } from '../../lib/career/careerHelpers.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';
import { useSeo } from '../../lib/seo.js';
import { toSafeWebHref } from '../../lib/validators.js';

const EMPTY_FORM = {
  company: '',
  position: '',
  location: '',
  workMode: 'unspecified',
  jobUrl: '',
  salaryRange: '',
  jobDescription: '',
  status: 'saved',
  priority: 'medium',
  resumeId: '',
  coverLetterId: '',
  appliedAt: '',
  deadlineAt: '',
  followUpAt: '',
  notes: '',
};

function toDateInputValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function JobTracker() {
  const isTouch = useTouchDevice();
  useSeo({
    title: 'Job Application Tracker | Resume PRO',
    description: 'Track job opportunities, application statuses, deadlines, notes, and follow-ups in list or Kanban view.',
  });

  const navigate = useNavigate();
  const { token } = useAuth();
  const { addToast } = useToasts();

  const [applications, setApplications] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [coverLetters, setCoverLetters] = useState([]);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // View & Filters
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'kanban'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [reminderOnly, setReminderOnly] = useState(false);
  const [sortBy, setSortBy] = useState('updated');

  // Modal & Drag
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [draggedId, setDraggedId] = useState(null);

  const loadData = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [appsRes, resList, clRes] = await Promise.all([
        apiListApplications(),
        apiGetMyResumes({ token }).catch(() => []),
        apiListCoverLetters().catch(() => ({ coverLetters: [] })),
      ]);
      setApplications(appsRes.applications || []);
      setMigrationRequired(Boolean(appsRes.migrationRequired));
      setResumes(Array.isArray(resList) ? resList : []);
      setCoverLetters(Array.isArray(clRes?.coverLetters) ? clRes.coverLetters : []);
    } catch (err) {
      if (err?.status === 401) navigate('/auth');
      else setError(err?.message || 'Unable to load job applications.');
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const list = applications.filter((app) => {
      if (statusFilter !== 'all' && app.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && app.priority !== priorityFilter) return false;
      if (reminderOnly) {
        const hasDueFollowUp = app.followUpAt && new Date(app.followUpAt).getTime() <= now + 72 * 3600_000;
        const hasDeadline = app.deadlineAt && new Date(app.deadlineAt).getTime() >= now - 24 * 3600_000;
        if (!hasDueFollowUp && !hasDeadline) return false;
      }
      if (!q) return true;
      return (
        (app.company || '').toLowerCase().includes(q) ||
        (app.position || '').toLowerCase().includes(q) ||
        (app.location || '').toLowerCase().includes(q) ||
        (app.notes || '').toLowerCase().includes(q) ||
        (app.jobDescription || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'company') return (a.company || '').localeCompare(b.company || '');
      if (sortBy === 'deadline') {
        const da = a.deadlineAt ? new Date(a.deadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.deadlineAt ? new Date(b.deadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      }
      if (sortBy === 'applied') {
        return new Date(b.appliedAt || b.createdAt || 0) - new Date(a.appliedAt || a.createdAt || 0);
      }
      return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
    });
  }, [applications, search, statusFilter, priorityFilter, reminderOnly, sortBy]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (app) => {
    setEditingId(app.id);
    setForm({
      company: app.company || '',
      position: app.position || '',
      location: app.location || '',
      workMode: app.workMode || 'unspecified',
      jobUrl: app.jobUrl || '',
      salaryRange: app.salaryRange || '',
      jobDescription: app.jobDescription || '',
      status: app.status || 'saved',
      priority: app.priority || 'medium',
      resumeId: app.resumeId || '',
      coverLetterId: app.coverLetterId || '',
      appliedAt: toDateInputValue(app.appliedAt),
      deadlineAt: toDateInputValue(app.deadlineAt),
      followUpAt: toDateInputValue(app.followUpAt),
      notes: app.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.company.trim() || !form.position.trim()) {
      addToast('error', 'Required Fields', 'Company and position are required.');
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      resumeId: form.resumeId || null,
      coverLetterId: form.coverLetterId || null,
      appliedAt: form.appliedAt ? new Date(form.appliedAt).toISOString() : null,
      deadlineAt: form.deadlineAt ? new Date(form.deadlineAt).toISOString() : null,
      followUpAt: form.followUpAt ? new Date(form.followUpAt).toISOString() : null,
    };
    try {
      if (editingId) {
        const res = await apiUpdateApplication(editingId, payload);
        setApplications((prev) => prev.map((a) => (a.id === editingId ? res.application : a)));
        addToast('success', 'Application Updated', `${form.position} at ${form.company} saved.`);
      } else {
        const res = await apiCreateApplication(payload);
        setApplications((prev) => [res.application, ...prev]);
        addToast('success', 'Job Added', `${form.position} at ${form.company} added to tracker.`);
      }
      setModalOpen(false);
    } catch (err) {
      addToast('error', 'Save Failed', err?.message || 'Unable to save job application.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (appId, newStatus) => {
    const prev = applications;
    setApplications((list) => list.map((a) => (a.id === appId ? { ...a, status: newStatus } : a)));
    try {
      const res = await apiUpdateApplicationStatus(appId, newStatus);
      if (res?.application) {
        setApplications((list) => list.map((a) => (a.id === appId ? res.application : a)));
      }
    } catch (err) {
      setApplications(prev);
      addToast('error', 'Status Update Failed', err?.message || 'Could not update application status.');
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await apiDeleteApplication(confirmDelete.id);
      setApplications((prev) => prev.filter((a) => a.id !== confirmDelete.id));
      addToast('success', 'Deleted', 'Removed job application.');
      setConfirmDelete(null);
    } catch (err) {
      addToast('error', 'Delete Failed', err?.message || 'Unable to delete application.');
    }
  };

  const statusMetaMap = useMemo(
    () => new Map(APPLICATION_STATUS_META.map((s) => [s.id, s])),
    []
  );

  return (
    <div className="w-full min-h-[75vh] py-4 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <CareerWorkspaceNav migrationRequired={migrationRequired} />

        {/* Header & View Switch */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-xl border border-border bg-card p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-foreground'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" aria-hidden="true" /> List View
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                aria-pressed={viewMode === 'kanban'}
                className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  viewMode === 'kanban' ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-foreground'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden="true" /> Kanban Board
              </button>
            </div>

            <span className="text-xs font-bold text-muted px-2">
              {filtered.length} of {applications.length} applications
            </span>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 w-fit"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add Job Opportunity
          </button>
        </div>

        {/* Search & Filters */}
        <div className="rounded-2xl border border-border bg-card p-4 mb-6 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search job applications"
              placeholder="Search company, position, location, notes, or JD..."
              className="w-full min-h-[42px] rounded-xl border border-border bg-background pl-10 pr-4 py-2 text-base sm:text-sm text-foreground outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-border bg-surface-elevated px-3 py-2 text-base sm:text-xs font-bold text-foreground"
            >
              <option value="all">All Statuses</option>
              {APPLICATION_STATUS_META.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-border bg-surface-elevated px-3 py-2 text-base sm:text-xs font-bold text-foreground"
            >
              <option value="all">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>

            <button
              type="button"
              onClick={() => setReminderOnly((v) => !v)}
              aria-pressed={reminderOnly}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                reminderOnly
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-400'
                  : 'border-border bg-surface-elevated text-muted hover:text-foreground'
              }`}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" /> Due / Deadlines
            </button>

            <select
              aria-label="Sort applications"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="min-h-[40px] rounded-xl border border-border bg-surface-elevated px-3 py-2 text-base sm:text-xs font-bold text-foreground"
            >
              <option value="updated">Recently Updated</option>
              <option value="deadline">Upcoming Deadline</option>
              <option value="applied">Date Applied</option>
              <option value="company">Company (A–Z)</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-2xl border border-border bg-card" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-error/30 bg-error/10 p-8 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-error mx-auto" />
            <p className="text-sm font-medium text-error">{error}</p>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-error/30 bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-3">
            <Briefcase className="h-12 w-12 text-muted mx-auto" />
            <h3 className="text-lg font-medium text-foreground">
              {applications.length === 0 ? 'No job applications tracked yet' : 'No matching applications'}
            </h3>
            <p className="text-xs text-muted max-w-md mx-auto">
              Save target roles with their job descriptions to track deadlines, follow-ups, resume matches, and interviews.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
            >
              <Plus className="h-3.5 w-3.5" /> Add First Job Opportunity
            </button>
          </div>
        ) : viewMode === 'list' ? (
          <div className="space-y-3">
            {filtered.map((app) => {
              const meta = statusMetaMap.get(app.status) || APPLICATION_STATUS_META[0];
              const linkedResume = resumes.find((r) => r.id === app.resumeId);
              return (
                <article
                  key={app.id}
                  className="rounded-xl border border-border bg-card p-5 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-primary/40 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                        {app.priority} priority
                      </span>
                      {app.workMode && app.workMode !== 'unspecified' && (
                        <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted">
                          {app.workMode}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="text-base font-medium text-foreground">{app.position}</h3>
                      <span className="text-sm font-medium text-primary-text">@ {app.company}</span>
                      {toSafeWebHref(app.jobUrl) && (
                        <a
                          href={toSafeWebHref(app.jobUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-muted hover:text-primary"
                        >
                          <ExternalLink className="h-3 w-3" /> Listing
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                      {app.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" /> {app.location}
                        </span>
                      )}
                      {app.appliedAt && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" /> Applied {new Date(app.appliedAt).toLocaleDateString()}
                        </span>
                      )}
                      {app.deadlineAt && (
                        <span className="inline-flex items-center gap-1 text-amber-400">
                          <Calendar className="h-3.5 w-3.5" /> Deadline {new Date(app.deadlineAt).toLocaleDateString()}
                        </span>
                      )}
                      {app.followUpAt && (
                        <span className="inline-flex items-center gap-1 text-sky-400">
                          <Bell className="h-3.5 w-3.5" /> Follow-up {new Date(app.followUpAt).toLocaleDateString()}
                        </span>
                      )}
                      {linkedResume && <span>Resume: {linkedResume.title}</span>}
                    </div>

                    {app.notes && <p className="text-xs text-muted line-clamp-2 pt-1">{app.notes}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Change status for ${app.company}`}
                      value={app.status}
                      onChange={(e) => handleStatusChange(app.id, e.target.value)}
                      className="min-h-[40px] rounded-xl border border-border bg-surface-elevated px-2.5 py-2 text-base sm:text-xs font-bold text-foreground"
                    >
                      {APPLICATION_STATUS_META.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => navigate(`/career/assistant?applicationId=${app.id}`)}
                      className="min-h-[40px] inline-flex items-center gap-1 rounded-xl bg-primary/15 border border-primary/30 px-3 py-2 text-xs font-bold text-primary hover:bg-primary/25 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Assist
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate(`/career/interviews?applicationId=${app.id}`)}
                      className="min-h-[40px] inline-flex items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover cursor-pointer"
                    >
                      <CalendarClock className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Interview
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(app)}
                      aria-label={`Edit ${app.position}`}
                      className="h-10 w-10 inline-flex items-center justify-center rounded-xl border border-border bg-surface-elevated text-foreground hover:bg-surface-hover cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(app)}
                      aria-label={`Delete ${app.position}`}
                      className="h-10 w-10 inline-flex items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* Adaptive Horizontal Snap Kanban Pipeline (Swipeable on Mobile/Tablet, Full Grid on 2XL) */
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted 2xl:hidden">
              <span className="font-mono text-[11px]">Swipe columns horizontally</span>
              <span className="font-mono text-[11px] tabular-nums">{filtered.length} tracked</span>
            </div>
            <div className="flex 2xl:grid 2xl:grid-cols-7 gap-3 overflow-x-auto snap-x snap-mandatory pb-3">
              {APPLICATION_STATUS_META.map((col) => {
                const colItems = filtered.filter((a) => a.status === col.id);
                return (
                  <section
                    key={col.id}
                    aria-label={`${col.label} column`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedId) {
                        handleStatusChange(draggedId, col.id);
                        setDraggedId(null);
                      }
                    }}
                    className="w-[82vw] max-w-[290px] sm:w-[270px] 2xl:w-auto shrink-0 snap-start rounded-2xl border border-border border-t-2 border-t-primary/40 bg-surface-elevated/60 p-3 min-h-[220px] sm:min-h-[300px] flex flex-col gap-2.5"
                  >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-medium text-foreground">
                      {col.label}
                    </span>
                    <span className="rounded-md bg-card border border-border px-2 py-0.5 text-[11px] font-mono text-muted tabular-nums">
                      {colItems.length}
                    </span>
                  </div>

                  <div className="space-y-2.5 flex-1">
                    {colItems.map((app) => (
                      <div
                        key={app.id}
                        draggable={!isTouch}
                        onDragStart={isTouch ? undefined : () => setDraggedId(app.id)}
                        className={`rounded-xl border border-border bg-card p-3 space-y-2 shadow-sm hover:border-primary/40 transition-colors ${
                          isTouch ? '' : 'cursor-grab active:cursor-grabbing'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-medium text-foreground line-clamp-1">{app.position}</div>
                          <div className="text-[11px] font-medium text-primary-text truncate">{app.company}</div>
                        </div>
                        {app.deadlineAt && (
                          <div className="text-[10px] font-medium text-amber-700 dark:text-amber-400">
                            Due {new Date(app.deadlineAt).toLocaleDateString()}
                          </div>
                        )}
                        <div>
                          <label htmlFor={`kanban-move-${app.id}`} className="sr-only">
                            Move {app.position} at {app.company} to status
                          </label>
                          <select
                            id={`kanban-move-${app.id}`}
                            value={app.status}
                            onChange={(e) => handleStatusChange(app.id, e.target.value)}
                            className="w-full min-h-[36px] rounded-lg border border-border bg-surface-elevated px-2 py-1 text-base sm:text-[11px] font-semibold text-foreground"
                          >
                            {APPLICATION_STATUS_META.map((s) => (
                              <option key={s.id} value={s.id}>
                                Stage: {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                          <button
                            type="button"
                            onClick={() => navigate(`/career/assistant?applicationId=${app.id}`)}
                            className="min-h-[34px] px-1 text-xs font-bold text-primary-text hover:underline"
                          >
                            Assist
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(app)}
                            className="min-h-[34px] px-1 text-xs font-bold text-muted hover:text-foreground"
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Application Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        title={editingId ? 'Edit Job Application' : 'Add Job Opportunity'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Company *</label>
              <input
                required
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="e.g. Stripe"
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Position *</label>
              <input
                required
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
                placeholder="e.g. Senior Backend Engineer"
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Location</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Bengaluru / Remote"
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Work Mode</label>
              <select
                value={form.workMode}
                onChange={(e) => setForm({ ...form, workMode: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              >
                <option value="unspecified">Unspecified</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">On-site</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              >
                {APPLICATION_STATUS_META.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Job Posting URL</label>
              <input
                value={form.jobUrl}
                onChange={(e) => setForm({ ...form, jobUrl: e.target.value })}
                placeholder="https://..."
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Compensation / Salary</label>
              <input
                value={form.salaryRange}
                onChange={(e) => setForm({ ...form, salaryRange: e.target.value })}
                placeholder="e.g. ₹28L – ₹36L"
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Applied Date</label>
              <input
                type="date"
                value={form.appliedAt}
                onChange={(e) => setForm({ ...form, appliedAt: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Application Deadline</label>
              <input
                type="date"
                value={form.deadlineAt}
                onChange={(e) => setForm({ ...form, deadlineAt: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Follow-up Reminder</label>
              <input
                type="date"
                value={form.followUpAt}
                onChange={(e) => setForm({ ...form, followUpAt: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Linked Resume</label>
              <select
                value={form.resumeId}
                onChange={(e) => setForm({ ...form, resumeId: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              >
                <option value="">None</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>{r.title || 'Untitled Resume'}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Linked Cover Letter</label>
              <select
                value={form.coverLetterId}
                onChange={(e) => setForm({ ...form, coverLetterId: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              >
                <option value="">None</option>
                {coverLetters.map((cl) => (
                  <option key={cl.id} value={cl.id}>{cl.title || 'Cover Letter'}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-muted mb-1">Job Description</label>
            <textarea
              rows={5}
              value={form.jobDescription}
              onChange={(e) => setForm({ ...form, jobDescription: e.target.value })}
              placeholder="Paste the job description to enable resume matching, gap detection, cover letter generation, and interview prep..."
              className="w-full rounded-xl border border-border bg-background p-3 text-base sm:text-xs text-foreground"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-muted mb-1">Notes</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Recruiter contact, referral details, follow-up notes..."
              className="w-full rounded-xl border border-border bg-background p-3 text-base sm:text-xs text-foreground"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button type="button" onClick={() => setModalOpen(false)} className="min-h-[40px] rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Job'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        size="sm"
        title="Delete Job Application?"
      >
        {confirmDelete && (
          <div className="space-y-4">
            <p className="text-xs text-muted leading-relaxed">
              Remove <strong className="text-foreground">{confirmDelete.position}</strong> at{' '}
              <strong className="text-foreground">{confirmDelete.company}</strong> from your tracker?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(null)} className="min-h-[40px] rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground">
                Cancel
              </button>
              <button type="button" onClick={handleDelete} className="min-h-[40px] rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700">
                Delete
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
