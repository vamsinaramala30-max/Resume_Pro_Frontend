import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText,
  Mail,
  Briefcase,
  CalendarClock,
  Sparkles,
  UserCheck,
  Award,
  FolderOpen,
  ArrowRight,
  RefreshCw,
  Clock,
  Bell,
  Plus,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import CareerWorkspaceNav from '../../components/career/CareerWorkspaceNav.jsx';
import { apiGetCareerDashboard } from '../../lib/apiCareer.js';
import { APPLICATION_STATUS_META, INTERVIEW_STAGE_LABELS } from '../../lib/career/careerHelpers.js';
import { useAuth } from '../../lib/authStore.js';
import { useSeo } from '../../lib/seo.js';

export default function CareerDashboard() {
  useSeo({
    title: 'Career Dashboard | Resume PRO',
    description: 'Overview of your career profile, resumes, cover letters, job applications, and upcoming interviews.',
  });

  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiGetCareerDashboard();
      setData(res);
    } catch (err) {
      if (err?.status === 401) {
        navigate('/auth');
      } else {
        setError(err?.message || 'Unable to load Career Dashboard.');
      }
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = data?.stats || {};
  const profile = data?.profile || {};
  const completeness = data?.profileCompleteness || { percent: 0, missing: [] };
  const skillsOverview = data?.skillsOverview || { groups: [], topSkills: [], totalSkills: 0 };
  const recommendations = data?.recommendations || [];
  const upcomingInterviews = data?.upcomingInterviews || [];
  const dueFollowUps = data?.dueFollowUps || [];
  const activities = data?.recentActivities || [];

  return (
    <div className="w-full min-h-[75vh] py-4 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <CareerWorkspaceNav migrationRequired={Boolean(data?.migrationRequired)} />

        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-36 rounded-3xl border border-border bg-card" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 rounded-2xl border border-border bg-card" />
              ))}
            </div>
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 h-72 rounded-3xl border border-border bg-card" />
              <div className="h-72 rounded-3xl border border-border bg-card" />
            </div>
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-8 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-rose-400 mx-auto" />
            <p className="text-sm font-medium text-rose-300">{error}</p>
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-surface-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Hero Career Overview & Quick Actions */}
            <section className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
                    <UserCheck className="h-3.5 w-3.5" />
                    Personal Career Overview
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-foreground">
                    Welcome back, {user?.name || 'Professional'}
                  </h2>
                  <p className="text-sm text-muted">
                    {profile.headline
                      ? `${profile.headline}${profile.location ? ` • ${profile.location}` : ''}`
                      : 'Set your headline, experience, skills, and projects in Career Profile to reuse verified data across resumes.'}
                  </p>
                  {profile.targetRoles?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] font-bold uppercase text-muted mr-1">Target Roles:</span>
                      {profile.targetRoles.map((role) => (
                        <span
                          key={role}
                          className="rounded-lg border border-border bg-surface-elevated px-2.5 py-0.5 text-xs font-semibold text-foreground"
                        >
                          {role}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
                  <div className="w-full sm:w-64 rounded-2xl border border-border bg-surface-elevated p-4">
                    <div className="flex items-center justify-between text-xs font-bold mb-2">
                      <span className="text-muted">Career Profile Strength</span>
                      <span className="text-primary">{completeness.percent}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-background overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${completeness.percent}%` }}
                      />
                    </div>
                    <Link
                      to="/career/profile"
                      className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                    >
                      {completeness.percent < 100 ? 'Complete missing sections' : 'Manage Career Profile'}
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      to="/builder"
                      state={{ fresh: true }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 transition"
                    >
                      <Plus className="h-3.5 w-3.5" /> New Resume
                    </Link>
                    <Link
                      to="/career/jobs"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
                    >
                      <Briefcase className="h-3.5 w-3.5 text-primary" /> Track Job
                    </Link>
                  </div>
                </div>
              </div>
            </section>

            {/* Core Statistics */}
            <section aria-label="Career statistics" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                {
                  label: 'Resumes',
                  value: stats.resumesCount ?? 0,
                  sub: `${stats.masterResumesCount ?? 0} Master`,
                  icon: FileText,
                  to: '/career/documents',
                },
                {
                  label: 'Avg ATS Score',
                  value: `${stats.avgAtsScore ?? 0}%`,
                  sub: 'Across saved resumes',
                  icon: Award,
                  to: '/resumes',
                },
                {
                  label: 'Cover Letters',
                  value: stats.coverLettersCount ?? 0,
                  sub: `${stats.documentsCount ?? 0} Uploaded docs`,
                  icon: Mail,
                  to: '/career/documents',
                },
                {
                  label: 'Job Applications',
                  value: stats.applicationsTotal ?? 0,
                  sub: `${stats.applicationsByStatus?.interview ?? 0} in Interview`,
                  icon: Briefcase,
                  to: '/career/jobs',
                },
                {
                  label: 'Upcoming Interviews',
                  value: stats.upcomingInterviewsCount ?? 0,
                  sub: `${stats.dueFollowUpsCount ?? 0} follow-ups due`,
                  icon: CalendarClock,
                  to: '/career/interviews',
                },
                {
                  label: 'Verified Skills',
                  value: skillsOverview.totalSkills ?? 0,
                  sub: `${stats.experienceCount ?? 0} roles • ${stats.projectsCount ?? 0} projects`,
                  icon: Sparkles,
                  to: '/career/profile',
                },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <Link
                    key={stat.label}
                    to={stat.to}
                    className="rounded-2xl border border-border bg-card p-4 shadow-card hover:border-primary/40 transition flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                        {stat.label}
                      </span>
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <div className="text-2xl font-black text-foreground">{stat.value}</div>
                    <div className="text-[11px] text-muted mt-1 truncate">{stat.sub}</div>
                  </Link>
                );
              })}
            </section>

            {/* Main Grid */}
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Left 2 cols: Recommendations, Skills & Experience, Pipeline */}
              <div className="lg:col-span-2 space-y-6">
                {/* Useful Career Recommendations */}
                <section className="rounded-3xl border border-border bg-card p-6 shadow-card">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-black text-foreground flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-primary" />
                      Actionable Career Recommendations
                    </h3>
                    <span className="text-[11px] text-muted">Grounded in your saved workspace data</span>
                  </div>

                  {recommendations.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border p-6 text-center text-xs text-muted">
                      <CheckCircle2 className="h-6 w-6 text-emerald-400 mx-auto mb-2" />
                      Your career workspace is in great shape! Add new target roles or job applications to receive tailored suggestions.
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-3">
                      {recommendations.map((rec) => (
                        <div
                          key={rec.id}
                          className="rounded-2xl border border-border bg-surface-elevated p-4 flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase border ${
                                  rec.priority === 'high'
                                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                                    : rec.priority === 'medium'
                                      ? 'bg-sky-500/15 text-sky-400 border-sky-500/30'
                                      : 'bg-surface-hover text-muted border-border'
                                }`}
                              >
                                {rec.priority} priority
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-foreground">{rec.title}</h4>
                            <p className="text-xs text-muted mt-1 leading-relaxed">{rec.description}</p>
                          </div>
                          <Link
                            to={rec.actionPath}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline w-fit"
                          >
                            {rec.actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Skills & Experience Overview */}
                <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-black text-foreground flex items-center gap-2">
                      <Award className="h-4 w-4 text-primary" />
                      Skills &amp; Experience Overview
                    </h3>
                    <Link to="/career/profile" className="text-xs font-bold text-primary hover:underline">
                      Edit Career Profile →
                    </Link>
                  </div>

                  <div className="grid sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-border bg-surface-elevated p-3">
                      <div className="text-[11px] font-bold text-muted uppercase">Experience</div>
                      <div className="text-lg font-black text-foreground mt-0.5">{stats.experienceCount ?? 0} Roles</div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface-elevated p-3">
                      <div className="text-[11px] font-bold text-muted uppercase">Projects</div>
                      <div className="text-lg font-black text-foreground mt-0.5">{stats.projectsCount ?? 0} Built</div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface-elevated p-3">
                      <div className="text-[11px] font-bold text-muted uppercase">Education</div>
                      <div className="text-lg font-black text-foreground mt-0.5">{stats.educationCount ?? 0} Degrees</div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface-elevated p-3">
                      <div className="text-[11px] font-bold text-muted uppercase">Folders</div>
                      <div className="text-lg font-black text-foreground mt-0.5">{stats.foldersCount ?? 0} Active</div>
                    </div>
                  </div>

                  {skillsOverview.topSkills?.length > 0 ? (
                    <div className="space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-muted">
                        Verified Skills ({skillsOverview.totalSkills})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {skillsOverview.topSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-lg border border-border bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-foreground"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-border p-5 text-xs text-muted flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span>No verified skills in your Career Profile yet. Add them or import from an existing resume.</span>
                      <Link
                        to="/career/profile"
                        className="rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shrink-0 w-fit"
                      >
                        Populate Profile
                      </Link>
                    </div>
                  )}
                </section>

                {/* Job Application Pipeline Summary */}
                <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-black text-foreground flex items-center gap-2">
                      <Briefcase className="h-4 w-4 text-primary" />
                      Application Pipeline
                    </h3>
                    <Link to="/career/jobs" className="text-xs font-bold text-primary hover:underline">
                      Open Tracker →
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                    {APPLICATION_STATUS_META.map((st) => (
                      <Link
                        key={st.id}
                        to="/career/jobs"
                        className="rounded-xl border border-border bg-surface-elevated p-3 text-center hover:border-primary/40 transition"
                      >
                        <div className="text-lg font-black text-foreground">
                          {stats.applicationsByStatus?.[st.id] ?? 0}
                        </div>
                        <div className="text-[11px] font-bold text-muted">{st.label}</div>
                      </Link>
                    ))}
                  </div>
                </section>
              </div>

              {/* Right Col: Upcoming Reminders & Recent Career Activities */}
              <div className="space-y-6">
                {/* Upcoming Interviews & Follow-up Reminders */}
                <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-black text-foreground flex items-center gap-2">
                      <Bell className="h-4 w-4 text-primary" />
                      Upcoming Schedule
                    </h3>
                    <Link to="/career/interviews" className="text-xs font-bold text-primary hover:underline">
                      All
                    </Link>
                  </div>

                  {upcomingInterviews.length === 0 && dueFollowUps.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border p-5 text-center text-xs text-muted">
                      No upcoming interviews or follow-up reminders scheduled.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {upcomingInterviews.map((iv) => (
                        <Link
                          key={iv.id}
                          to="/career/interviews"
                          className="block rounded-2xl border border-amber-500/25 bg-amber-500/5 p-3.5 hover:border-amber-500/50 transition"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-amber-400">
                            <span>{INTERVIEW_STAGE_LABELS[iv.stage] || iv.stage}</span>
                            <span>{new Date(iv.scheduledAt).toLocaleDateString()}</span>
                          </div>
                          <div className="text-sm font-bold text-foreground mt-0.5 truncate">
                            {iv.company} — {iv.position}
                          </div>
                          <div className="text-[11px] text-muted mt-0.5">
                            {new Date(iv.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            {iv.locationOrLink ? ` • ${iv.locationOrLink}` : ''}
                          </div>
                        </Link>
                      ))}

                      {dueFollowUps.map((app) => (
                        <Link
                          key={app.id}
                          to="/career/jobs"
                          className="block rounded-2xl border border-border bg-surface-elevated p-3.5 hover:border-primary/40 transition"
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold text-sky-400">
                            <span>Follow-up Reminder</span>
                            <span>{new Date(app.followUpAt).toLocaleDateString()}</span>
                          </div>
                          <div className="text-sm font-bold text-foreground mt-0.5 truncate">
                            {app.company} — {app.position}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>

                {/* Recent Career Activities */}
                <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-black text-foreground flex items-center gap-2">
                      <Clock className="h-4 w-4 text-primary" />
                      Recent Career Activity
                    </h3>
                    <FolderOpen className="h-4 w-4 text-muted" />
                  </div>

                  {activities.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border p-5 text-center text-xs text-muted">
                      Activities from updating your profile, uploading documents, tracking jobs, and scheduling interviews will appear here.
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {activities.map((act) => (
                        <li
                          key={act.id}
                          className="flex items-start gap-3 border-b border-border/60 pb-2.5 last:border-none last:pb-0"
                        >
                          <span className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-foreground">{act.title}</p>
                            <p className="text-[11px] text-muted mt-0.5">
                              {new Date(act.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
