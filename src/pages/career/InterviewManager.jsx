import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CalendarClock,
  Plus,
  Bell,
  BellRing,
  Calendar,
  MapPin,
  User,
  Pencil,
  Trash2,
  Download,
  Loader2,
  RefreshCw,
  AlertCircle,
  Search,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Modal } from '../../components/ui/Modal.jsx';
import CareerWorkspaceNav from '../../components/career/CareerWorkspaceNav.jsx';
import { EDITORIAL_EASE, isMotionDomAvailable } from '../../lib/motionConfig.js';
import {
  apiListInterviews,
  apiCreateInterview,
  apiUpdateInterview,
  apiDeleteInterview,
  apiListApplications,
} from '../../lib/apiCareer.js';
import {
  INTERVIEW_STAGE_LABELS,
  buildInterviewIcs,
  getDueReminders,
} from '../../lib/career/careerHelpers.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';
import { useSeo } from '../../lib/seo.js';

const EMPTY_INTERVIEW = {
  applicationId: '',
  company: '',
  position: '',
  stage: 'phone_screen',
  status: 'scheduled',
  scheduledAt: '',
  durationMinutes: 45,
  locationOrLink: '',
  interviewerName: '',
  notes: '',
  reminderMinutesBefore: 60,
  prepQuestions: [],
};

function toDateTimeLocalValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function InterviewManager() {
  useSeo({
    title: 'Interview Management | Resume PRO',
    description: 'Schedule interviews, track stages, maintain notes and prep questions, and receive reminders.',
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { token } = useAuth();
  const { addToast } = useToasts();

  const [interviews, setInterviews] = useState([]);
  const [applications, setApplications] = useState([]);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);

  // Notification permission
  const supportsNotifications = typeof window !== 'undefined' && typeof window.Notification !== 'undefined';
  const [notifPerm, setNotifPerm] = useState(() =>
    supportsNotifications ? window.Notification.permission : 'unsupported'
  );

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_INTERVIEW);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadData = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [ivRes, appsRes] = await Promise.all([
        apiListInterviews(),
        apiListApplications().catch(() => ({ applications: [] })),
      ]);
      setInterviews(ivRes.interviews || []);
      setMigrationRequired(Boolean(ivRes.migrationRequired));
      setApplications(appsRes.applications || []);

      const appIdParam = searchParams.get('applicationId');
      if (appIdParam) {
        const app = (appsRes.applications || []).find((a) => a.id === appIdParam);
        if (app) {
          setEditingId(null);
          setForm({
            ...EMPTY_INTERVIEW,
            applicationId: app.id,
            company: app.company || '',
            position: app.position || '',
          });
          setModalOpen(true);
        }
      }
    } catch (err) {
      if (err?.status === 401) navigate('/auth');
      else setError(err?.message || 'Unable to load interviews.');
    } finally {
      setLoading(false);
    }
  }, [token, navigate, searchParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const dueReminders = useMemo(
    () => getDueReminders(interviews, applications),
    [interviews, applications]
  );

  const requestBrowserNotifications = async () => {
    if (!supportsNotifications) return;
    try {
      const result = await window.Notification.requestPermission();
      setNotifPerm(result);
      if (result === 'granted') {
        addToast('success', 'Reminders Enabled', 'You will receive browser alerts for upcoming interviews while the workspace is open.');
      }
    } catch {
      // ignore
    }
  };

  // Trigger browser notification if within lead window when tab is open
  useEffect(() => {
    if (notifPerm !== 'granted' || !supportsNotifications) return;
    const key = 'resumeProNotifiedInterviewsV1';
    let seen = new Set();
    try {
      seen = new Set(JSON.parse(sessionStorage.getItem(key) || '[]'));
    } catch {
      seen = new Set();
    }
    const now = Date.now();
    for (const iv of interviews) {
      if (!['scheduled', 'rescheduled'].includes(iv.status) || seen.has(iv.id)) continue;
      const diffMin = (new Date(iv.scheduledAt).getTime() - now) / 60000;
      if (diffMin >= 0 && diffMin <= (iv.reminderMinutesBefore || 60)) {
        try {
          new window.Notification(`Upcoming Interview: ${iv.company}`, {
            body: `${INTERVIEW_STAGE_LABELS[iv.stage] || iv.stage} — ${iv.position} at ${new Date(iv.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          });
          seen.add(iv.id);
          sessionStorage.setItem(key, JSON.stringify(Array.from(seen)));
        } catch {
          // ignore
        }
      }
    }
  }, [interviews, notifPerm, supportsNotifications]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interviews.filter((iv) => {
      if (statusFilter !== 'all' && iv.status !== statusFilter) return false;
      if (stageFilter !== 'all' && iv.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        (iv.company || '').toLowerCase().includes(q) ||
        (iv.position || '').toLowerCase().includes(q) ||
        (iv.interviewerName || '').toLowerCase().includes(q) ||
        (iv.notes || '').toLowerCase().includes(q)
      );
    });
  }, [interviews, search, statusFilter, stageFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_INTERVIEW);
    setModalOpen(true);
  };

  const openEditModal = (iv) => {
    setEditingId(iv.id);
    setForm({
      applicationId: iv.applicationId || '',
      company: iv.company || '',
      position: iv.position || '',
      stage: iv.stage || 'phone_screen',
      status: iv.status || 'scheduled',
      scheduledAt: toDateTimeLocalValue(iv.scheduledAt),
      durationMinutes: iv.durationMinutes || 45,
      locationOrLink: iv.locationOrLink || '',
      interviewerName: iv.interviewerName || '',
      notes: iv.notes || '',
      reminderMinutesBefore: iv.reminderMinutesBefore ?? 60,
      prepQuestions: iv.prepQuestions || [],
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.company.trim() || !form.position.trim() || !form.scheduledAt) {
      addToast('error', 'Required Fields', 'Company, position, and date/time are required.');
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      applicationId: form.applicationId || null,
      scheduledAt: new Date(form.scheduledAt).toISOString(),
      durationMinutes: Number(form.durationMinutes) || 45,
      reminderMinutesBefore: Number(form.reminderMinutesBefore) || 0,
    };
    try {
      if (editingId) {
        const res = await apiUpdateInterview(editingId, payload);
        setInterviews((prev) => prev.map((x) => (x.id === editingId ? res.interview : x)));
        addToast('success', 'Interview Updated', 'Saved interview schedule and notes.');
      } else {
        const res = await apiCreateInterview(payload);
        setInterviews((prev) => [...prev, res.interview].sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)));
        addToast('success', 'Interview Scheduled', `${form.company} interview added.`);
      }
      setModalOpen(false);
    } catch (err) {
      addToast('error', 'Save Failed', err?.message || 'Unable to save interview.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadIcs = (iv) => {
    const ics = buildInterviewIcs(iv);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(iv.company || 'interview').replace(/[^a-z0-9]+/gi, '-')}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSaveInlineNotes = async (iv, nextNotes) => {
    try {
      const res = await apiUpdateInterview(iv.id, { notes: nextNotes });
      setInterviews((prev) => prev.map((x) => (x.id === iv.id ? res.interview : x)));
      addToast('success', 'Notes Saved', 'Updated interview notes.');
    } catch (err) {
      addToast('error', 'Save Failed', err?.message || 'Unable to save notes.');
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await apiDeleteInterview(confirmDelete.id);
      setInterviews((prev) => prev.filter((x) => x.id !== confirmDelete.id));
      setConfirmDelete(null);
      addToast('success', 'Deleted', 'Removed interview.');
    } catch (err) {
      addToast('error', 'Delete Failed', err?.message || 'Unable to delete interview.');
    }
  };

  return (
    <div className="w-full min-h-[75vh] py-4 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <CareerWorkspaceNav migrationRequired={migrationRequired} />

        {/* Reminders Banner & Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-2">
            {supportsNotifications && notifPerm !== 'granted' && (
              <button
                type="button"
                onClick={requestBrowserNotifications}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover"
              >
                <Bell className="h-3.5 w-3.5 text-primary" />
                Enable Browser Reminders
              </button>
            )}
            {notifPerm === 'granted' && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-400">
                <BellRing className="h-3.5 w-3.5" /> Browser Reminders Active
              </span>
            )}
            {dueReminders.filter((r) => r.kind === 'interview').length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-400">
                {dueReminders.filter((r) => r.kind === 'interview').length} upcoming interview(s) within 48h
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 w-fit"
          >
            <Plus className="h-4 w-4" /> Schedule Interview
          </button>
        </div>

        {/* Search & Filters */}
        <div className="rounded-2xl border border-border bg-card p-4 mb-6 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search interviews"
              placeholder="Search company, position, interviewer, or notes..."
              className="w-full min-h-[44px] rounded-xl border border-border bg-background pl-10 pr-4 py-2 text-base sm:text-sm text-foreground outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="min-h-[42px] rounded-xl border border-border bg-surface-elevated px-3 py-2 text-base sm:text-xs font-bold text-foreground"
            >
              <option value="all">All Stages</option>
              {Object.entries(INTERVIEW_STAGE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>{lbl}</option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[42px] rounded-xl border border-border bg-surface-elevated px-3 py-2 text-base sm:text-xs font-bold text-foreground"
            >
              <option value="all">All Statuses</option>
              <option value="scheduled">Scheduled</option>
              <option value="rescheduled">Rescheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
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
            <button type="button" onClick={loadData} className="inline-flex items-center gap-1.5 rounded-lg border border-error/30 bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-hover">
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-3">
            <CalendarClock className="h-12 w-12 text-muted mx-auto" />
            <h3 className="text-lg font-medium text-foreground">No interviews scheduled</h3>
            <p className="text-xs text-muted max-w-md mx-auto">
              Track interview rounds, interviewer details, preparation notes, and calendar invites in one place.
            </p>
            <button type="button" onClick={openCreateModal} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors">
              <Plus className="h-3.5 w-3.5" /> Schedule First Interview
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((iv) => {
              const isExpanded = expandedId === iv.id;
              const notesDrawer = (
                <InterviewNotesDrawer
                  interview={iv}
                  onSaveNotes={(notes) => handleSaveInlineNotes(iv, notes)}
                  onOpenAssistant={() =>
                    navigate(
                      iv.applicationId
                        ? `/career/assistant?applicationId=${iv.applicationId}`
                        : '/career/assistant'
                    )
                  }
                />
              );
              return (
                <article
                  key={iv.id}
                  className="rounded-xl border border-border bg-card p-5 shadow-card space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary-text">
                          {INTERVIEW_STAGE_LABELS[iv.stage] || iv.stage}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${
                            iv.status === 'completed'
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                              : iv.status === 'cancelled'
                                ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400'
                                : 'border-primary/30 bg-primary/10 text-primary-text'
                          }`}
                        >
                          {iv.status}
                        </span>
                        <span className="text-xs font-mono text-muted tabular-nums">
                          {iv.durationMinutes} min • Reminder {iv.reminderMinutesBefore}m prior
                        </span>
                      </div>

                      <h3 className="text-base font-medium text-foreground">
                        {iv.position} <span className="text-primary-text">@ {iv.company}</span>
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-primary-text shrink-0" aria-hidden="true" />
                          {new Date(iv.scheduledAt).toLocaleString()}
                        </span>
                        {iv.locationOrLink && (
                          <span className="inline-flex items-start gap-1 break-all">
                            <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" /> {iv.locationOrLink}
                          </span>
                        )}
                        {iv.interviewerName && (
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {iv.interviewerName}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDownloadIcs(iv)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover"
                      >
                        <Download className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" /> .ICS Calendar
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : iv.id)}
                        className="min-h-[40px] inline-flex items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover"
                      >
                        Notes &amp; Prep ({iv.prepQuestions?.length || 0})
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(iv)}
                        aria-label={`Edit ${iv.company} interview`}
                        className="h-10 w-10 inline-flex items-center justify-center rounded-xl border border-border bg-surface-elevated text-foreground hover:bg-surface-hover"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(iv)}
                        aria-label={`Delete ${iv.company} interview`}
                        className="h-10 w-10 inline-flex items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-400 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isMotionDomAvailable() ? (
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
                          className="overflow-hidden"
                        >
                          {notesDrawer}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  ) : (
                    isExpanded && notesDrawer
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Interview Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        title={editingId ? 'Edit Interview' : 'Schedule Interview'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {applications.length > 0 && (
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Link to Job Application (Optional)</label>
              <select
                value={form.applicationId}
                onChange={(e) => {
                  const id = e.target.value;
                  const app = applications.find((a) => a.id === id);
                  setForm((p) => ({
                    ...p,
                    applicationId: id,
                    company: app ? app.company : p.company,
                    position: app ? app.position : p.position,
                  }));
                }}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              >
                <option value="">Standalone Interview</option>
                {applications.map((a) => (
                  <option key={a.id} value={a.id}>{a.position} @ {a.company}</option>
                ))}
              </select>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Company *</label>
              <input
                required
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Position *</label>
              <input
                required
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Stage</label>
              <select
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              >
                {Object.entries(INTERVIEW_STAGE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              >
                <option value="scheduled">Scheduled</option>
                <option value="rescheduled">Rescheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Date &amp; Time *</label>
              <input
                required
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Duration (Minutes)</label>
              <input
                type="number"
                min={10}
                max={480}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Meeting Link / Location</label>
              <input
                value={form.locationOrLink}
                onChange={(e) => setForm({ ...form, locationOrLink: e.target.value })}
                placeholder="https://meet.google.com/..."
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Interviewer Name(s)</label>
              <input
                value={form.interviewerName}
                onChange={(e) => setForm({ ...form, interviewerName: e.target.value })}
                placeholder="e.g. Rohan K. (Staff Eng)"
                className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-muted mb-1">Reminder Lead Time</label>
            <select
              value={form.reminderMinutesBefore}
              onChange={(e) => setForm({ ...form, reminderMinutesBefore: Number(e.target.value) })}
              className="w-full min-h-[42px] rounded-xl border border-border bg-background px-3 py-2 text-base sm:text-sm text-foreground"
            >
              <option value={15}>15 minutes before</option>
              <option value={30}>30 minutes before</option>
              <option value={60}>1 hour before</option>
              <option value={180}>3 hours before</option>
              <option value={1440}>24 hours before</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-muted mb-1">Interview Notes</label>
            <textarea
              rows={4}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Topics to review, questions to ask the interviewer, post-interview reflections..."
              className="w-full rounded-xl border border-border bg-background p-3 text-base sm:text-xs text-foreground"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button type="button" onClick={() => setModalOpen(false)} className="min-h-[40px] rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Schedule'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        size="sm"
        title="Delete Interview?"
      >
        {confirmDelete && (
          <div className="space-y-4">
            <p className="text-xs text-muted leading-relaxed">
              Remove the <strong className="text-foreground">{INTERVIEW_STAGE_LABELS[confirmDelete.stage] || confirmDelete.stage}</strong> interview with <strong className="text-foreground">{confirmDelete.company}</strong>?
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

function InterviewNotesDrawer({ interview, onSaveNotes, onOpenAssistant }) {
  const [draftNotes, setDraftNotes] = useState(interview.notes || '');

  return (
    <div className="pt-4 border-t border-border space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-foreground">Interview Notes &amp; Reflections</label>
          <button
            type="button"
            onClick={() => onSaveNotes(draftNotes)}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"
          >
            Save Notes
          </button>
        </div>
        <textarea
          rows={3}
          value={draftNotes}
          onChange={(e) => setDraftNotes(e.target.value)}
          placeholder="Add prep notes, questions for the team, or feedback..."
          className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-foreground">
            Saved Prep Questions ({interview.prepQuestions?.length || 0})
          </span>
          <button type="button" onClick={onOpenAssistant} className="text-xs font-bold text-primary hover:underline">
            Generate More in Job Assistant →
          </button>
        </div>
        {(!interview.prepQuestions || interview.prepQuestions.length === 0) ? (
          <p className="text-xs text-muted">No prep questions saved for this interview yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-2.5">
            {interview.prepQuestions.map((q, idx) => (
              <div key={q.id || idx} className="rounded-xl border border-border bg-surface-elevated p-3 text-xs space-y-1">
                <div className="font-bold text-foreground">{q.question}</div>
                {q.suggestedTalkingPoints?.length > 0 && (
                  <ul className="list-disc pl-4 text-muted">
                    {q.suggestedTalkingPoints.map((pt, i) => <li key={i}>{pt}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
