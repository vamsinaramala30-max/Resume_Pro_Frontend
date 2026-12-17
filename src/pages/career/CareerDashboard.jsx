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
  ChevronDown,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { EDITORIAL_EASE, isMotionDomAvailable } from '../../lib/motionConfig.js';
import CareerWorkspaceNav from '../../components/career/CareerWorkspaceNav.jsx';
import { PageSkeleton, ErrorState } from '../../components/ui/index.jsx';
import { apiGetCareerDashboard } from '../../lib/apiCareer.js';
import { apiGetAssessmentGate, apiGetAssessmentDashboard } from '../../lib/apiAssessment.js';
import AssessmentGateNotice from '../../components/assessments/AssessmentGateNotice.jsx';
import { APPLICATION_STATUS_META, INTERVIEW_STAGE_LABELS } from '../../lib/career/careerHelpers.js';
import { useAuth } from '../../lib/authStore.js';
import { useSeo } from '../../lib/seo.js';
import { StaggerGrid, StaggerItem } from '../../components/ui/MotionPrimitives.jsx';

export default function CareerDashboard() {
  useSeo({
    title: 'Career Dashboard | Resume PRO',
    description: 'Overview of your career profile, resumes, cover letters, job applications, and upcoming interviews.',
  });

  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [data, setData] = useState(null);
  const [assessmentGate, setAssessmentGate] = useState(null);
  const [assessmentSummary, setAssessmentSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedRecId, setExpandedRecId] = useState(null);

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
      if (!res?.assessmentMigrationRequired) {
        const [gateRes, assessRes] = await Promise.all([
          apiGetAssessmentGate(),
          apiGetAssessmentDashboard().catch((err) => {
            if (err?.code === 'ASSESSMENT_MIGRATION_REQUIRED') return { migrationRequired: true };
            throw err;
          }),
        ]);
        if (gateRes) setAssessmentGate(gateRes?.gate ?? gateRes);
        if (assessRes?.summary) setAssessmentSummary(assessRes.summary);
      } else {
        setAssessmentGate(null);
        setAssessmentSummary(null);
      }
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
        <CareerWorkspaceNav
          migrationRequired={Boolean(data?.migrationRequired)}
          assessmentMigrationRequired={Boolean(data?.assessmentMigrationRequired)}
        />

        {loading ? (
          <PageSkeleton cards={4} rows={2} />
        ) : error ? (
          <ErrorState
            title="Unable to load Career Dashboard"
            message={error}
            onRetry={loadDashboard}
          />
        ) : (
          <div className="space-y-6">
            {assessmentGate && (
              !assessmentGate.unlocked ||
              (assessmentGate.pendingSkills?.length || 0) > 0 ||
              (assessmentGate.failedSkills?.length || 0) > 0 ||
              (!assessmentGate.onboardingCompleted && !assessmentGate.onboardingSkipped)
            ) && (
              <AssessmentGateNotice gate={assessmentGate} variant="banner" showPendingWhenUnlocked />
            )}
            {/* Hero Career Overview & Quick Actions */}
            <section className="rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-card">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <div className="font-mono text-xs text-primary-text">
                    Career Overview
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-normal text-foreground">
                    {user?.name ? `${user.name}’s Workspace` : 'Career Workspace'}
                  </h2>
                  <p className="text-sm text-muted">
                    {profile.headline
                      ? `${profile.headline}${profile.location ? ` • ${profile.location}` : ''}`
                      : 'Set your headline, experience, skills, and projects in Career Profile to reuse verified data across resumes.'}
                  </p>
                  {profile.targetRoles?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-xs font-medium text-muted mr-1">Target roles:</span>
                      {profile.targetRoles.map((role) => (
                        <span
                          key={role}
                          className="rounded-md border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-foreground"
                        >
                          {role}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
                  <div className="w-full sm:w-64 rounded-xl border border-border bg-surface p-4">
                    <div className="flex items-center justify-between text-xs font-medium mb-2 tabular-nums">
                      <span className="text-muted">Profile Completion</span>
                      <span className="text-primary-text font-mono">
                        {completeness.completed ?? 0} / {completeness.total ?? 7} sections
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-background border border-border overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-300"
                        style={{ width: `${completeness.percent}%` }}
                      />
                    </div>
                    <Link
                      to="/career/profile"
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline"
                    >
                      {(completeness.missing?.length || 0) > 0 ? 'Complete missing sections' : 'Manage Career Profile'}
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      to="/builder"
                      state={{ fresh: true }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" /> New Resume
                    </Link>
                    <Link
                      to="/career/jobs"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
                    >
                      <Briefcase className="h-3.5 w-3.5 text-primary-text" /> Track Job
                    </Link>
                  </div>
                </div>
              </div>
            </section>

            {/* Core Statistics */}
            <StaggerGrid stagger={0.04} aria-label="Career statistics" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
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
                  label: assessmentSummary?.completedCount > 0 ? 'Assessed & Saved Skills' : 'Saved Skills',
                  value: skillsOverview.totalSkills ?? 0,
                  sub:
                    assessmentSummary?.totalSelectedSkills > 0
                      ? `${assessmentSummary.completedCount}/${assessmentSummary.totalSelectedSkills} verified${assessmentSummary.averageBestScore !== null && assessmentSummary.averageBestScore !== undefined ? ` • Avg ${assessmentSummary.averageBestScore}%` : ''}`
                      : `${stats.experienceCount ?? 0} roles • ${stats.projectsCount ?? 0} projects`,
                  icon: Sparkles,
                  to: '/skills',
                },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <StaggerItem key={stat.label} className="h-full">
                    <Link
                      to={stat.to}
                      className="h-full rounded-xl border border-border border-t-2 border-t-primary/25 bg-card p-4 hover:border-t-primary hover:bg-surface/60 transition-colors flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-muted">
                          {stat.label}
                        </span>
                        <Icon className="h-4 w-4 text-primary-text" />
                      </div>
                      <div className="text-2xl font-medium text-foreground font-mono tabular-nums">{stat.value}</div>
                      <div className="text-[11px] text-muted mt-1 truncate">{stat.sub}</div>
                    </Link>
                  </StaggerItem>
                );
              })}
            </StaggerGrid>

            {/* Main Grid */}
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Left 2 cols: Recommendations, Skills & Experience, Pipeline */}
              <div className="lg:col-span-2 space-y-6">
                {/* Useful Career Recommendations */}
                <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-card">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-medium text-foreground flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-primary-text" />
                      Actionable Recommendations
                    </h3>
                    <span className="text-xs text-muted">Based on your workspace data</span>
                  </div>

                  {recommendations.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted">
                      <CheckCircle2 className="h-6 w-6 text-emerald-500 mx-auto mb-2" />
                      Workspace is up to date. Add target roles or job applications to generate tailored suggestions.
                    </div>
                  ) : (
                    <div className="divide-y divide-border border-t border-border">
                      {recommendations.map((rec, idx) => {
                        const categoryLabelMap = {
                          skills_to_improve: 'Skills to Improve',
                          learning_topics: 'Learning Topics',
                          projects_to_build: 'Project to Build',
                          resume_improvements: 'Resume Improvement',
                          next_steps: 'Next Step',
                          profile: 'Career Profile',
                          resume: 'Resume Improvement',
                          documents: 'Documents',
                          job: 'Job Match',
                          application: 'Follow-Up',
                          interview: 'Interview Prep',
                          cover_letter: 'Cover Letter',
                        };
                        const isExpanded = expandedRecId === rec.id;
                        const canAnimate = isMotionDomAvailable();
                        return (
                          <div key={rec.id} className="py-4 first:pt-3.5 last:pb-1">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono text-[11px] tabular-nums text-primary-text">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span
                                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium border ${
                                      rec.priority === 'high'
                                        ? 'bg-primary/10 text-primary-text border-primary/25'
                                        : rec.priority === 'medium'
                                          ? 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/25'
                                          : 'bg-surface text-muted border-border'
                                    }`}
                                  >
                                    {rec.priority} priority
                                  </span>
                                  {rec.category && (
                                    <span className="text-[11px] font-mono text-muted">
                                      {categoryLabelMap[rec.category] || rec.category}
                                    </span>
                                  )}
                                </div>
                                <h4 className="text-sm font-medium text-foreground">{rec.title}</h4>
                                <p className="text-xs text-muted leading-relaxed">{rec.description}</p>
                              </div>

                              <div className="flex items-center gap-3 shrink-0 sm:pt-0.5">
                                {rec.whyRecommended && (
                                  <button
                                    type="button"
                                    aria-expanded={isExpanded}
                                    onClick={() =>
                                      setExpandedRecId((prev) => (prev === rec.id ? null : rec.id))
                                    }
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted hover:text-foreground hover:border-primary/35 transition-colors cursor-pointer"
                                  >
                                    Why
                                    <ChevronDown
                                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                                        isExpanded ? 'rotate-180 text-primary-text' : ''
                                      }`}
                                      aria-hidden="true"
                                    />
                                  </button>
                                )}
                                <Link
                                  to={rec.actionPath}
                                  className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-medium text-primary-text hover:underline"
                                >
                                  {rec.actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                              </div>
                            </div>

                            {rec.whyRecommended &&
                              (canAnimate ? (
                                <AnimatePresence initial={false}>
                                  {isExpanded && (
                                    <motion.div
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: 'auto', opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
                                      className="overflow-hidden"
                                    >
                                      <p className="mt-2.5 border-l-2 border-primary/40 pl-3 text-xs text-muted leading-relaxed">
                                        {rec.whyRecommended}
                                      </p>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              ) : (
                                isExpanded && (
                                  <p className="mt-2.5 border-l-2 border-primary/40 pl-3 text-xs text-muted leading-relaxed">
                                    {rec.whyRecommended}
                                  </p>
                                )
                              ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Skills & Experience Overview */}
                <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-medium text-foreground flex items-center gap-2">
                      <Award className="h-4 w-4 text-primary-text" />
                      Skills &amp; Experience Overview
                    </h3>
                    <Link to="/career/profile" className="text-xs font-medium text-primary-text hover:underline">
                      Edit Career Profile →
                    </Link>
                  </div>

                  <div className="grid sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-border bg-surface p-3">
                      <div className="text-xs text-muted">Experience</div>
                      <div className="text-lg font-medium text-foreground font-mono tabular-nums mt-0.5">{stats.experienceCount ?? 0} Roles</div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface p-3">
                      <div className="text-xs text-muted">Projects</div>
                      <div className="text-lg font-medium text-foreground font-mono tabular-nums mt-0.5">{stats.projectsCount ?? 0} Built</div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface p-3">
                      <div className="text-xs text-muted">Education</div>
                      <div className="text-lg font-medium text-foreground font-mono tabular-nums mt-0.5">{stats.educationCount ?? 0} Degrees</div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface p-3">
                      <div className="text-xs text-muted">Folders</div>
                      <div className="text-lg font-medium text-foreground font-mono tabular-nums mt-0.5">{stats.foldersCount ?? 0} Active</div>
                    </div>
                  </div>

                  {data?.skillEvidence?.assessed?.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center justify-between gap-2">
                        <span>Assessed Skills ({data.skillEvidence.assessed.length})</span>
                        <Link to="/skills" className="text-xs font-medium text-primary-text hover:underline">
                          View Assessment Reports →
                        </Link>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {data.skillEvidence.assessed.map((skill) => (
                          <Link
                            key={skill.skillId || skill.name}
                            to={skill.skillId ? `/skills/assess/${skill.skillId}` : '/skills'}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:border-emerald-500/50 transition-colors"
                          >
                            <span>{skill.name}</span>
                            {skill.bestScorePercent !== null && (
                              <span className="font-mono text-[11px] tabular-nums">{skill.bestScorePercent}%</span>
                            )}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {data?.skillEvidence?.pendingAssessment?.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-primary-text">
                        Pending / Retake Assessments ({data.skillEvidence.pendingAssessment.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {data.skillEvidence.pendingAssessment.map((skill) => (
                          <Link
                            key={skill.skillId || skill.name}
                            to={skill.skillId ? `/skills/assess/${skill.skillId}` : '/skills'}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary-text hover:border-primary/50 transition-colors"
                          >
                            <span>{skill.name}</span>
                            <span className="font-mono text-[11px]">
                              {skill.isFailedAssessment ? 'Retake' : 'Pending'}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {skillsOverview.topSkills?.length > 0 ? (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-muted">
                        Saved Profile Skills — User-Entered ({skillsOverview.totalSkills})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {skillsOverview.topSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    !data?.skillEvidence?.assessed?.length && (
                      <div className="rounded-xl border border-dashed border-border p-5 text-xs text-muted flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <span>No skills in your Career Profile yet. Complete assessments or add skills to build your profile.</span>
                        <Link
                          to="/career/profile"
                          className="rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shrink-0 w-fit"
                        >
                          Populate Profile
                        </Link>
                      </div>
                    )
                  )}
                </section>

                {/* Job Application Pipeline Summary */}
                <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-medium text-foreground flex items-center gap-2">
                      <Briefcase className="h-4 w-4 text-primary-text" />
                      Application Pipeline
                    </h3>
                    <Link to="/career/jobs" className="text-xs font-medium text-primary-text hover:underline">
                      Open Tracker →
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
                    {APPLICATION_STATUS_META.map((st) => (
                      <Link
                        key={st.id}
                        to="/career/jobs"
                        className="rounded-xl border border-border bg-surface p-3 text-center hover:border-primary/40 transition-colors"
                      >
                        <div className="text-lg font-medium text-foreground font-mono tabular-nums">
                          {stats.applicationsByStatus?.[st.id] ?? 0}
                        </div>
                        <div className="text-xs text-muted">{st.label}</div>
                      </Link>
                    ))}
                  </div>
                </section>
              </div>

              {/* Right Col: Upcoming Reminders & Recent Career Activities */}
              <div className="space-y-6">
                {/* Upcoming Interviews & Follow-up Reminders */}
                <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-medium text-foreground flex items-center gap-2">
                      <Bell className="h-4 w-4 text-primary-text" aria-hidden="true" />
                      Upcoming Schedule
                    </h3>
                    <Link to="/career/interviews" className="text-xs font-medium text-primary-text hover:underline">
                      All
                    </Link>
                  </div>

                  {upcomingInterviews.length === 0 && dueFollowUps.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted">
                      No upcoming interviews or follow-up reminders scheduled.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {upcomingInterviews.map((iv) => (
                        <Link
                          key={iv.id}
                          to="/career/interviews"
                          className="block rounded-xl border border-primary/25 bg-primary/5 p-3.5 hover:border-primary/50 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-medium text-primary-text">
                            <span>{INTERVIEW_STAGE_LABELS[iv.stage] || iv.stage}</span>
                            <span className="font-mono tabular-nums">{new Date(iv.scheduledAt).toLocaleDateString()}</span>
                          </div>
                          <div className="text-sm font-medium text-foreground mt-0.5 truncate">
                            {iv.company} — {iv.position}
                          </div>
                          <div className="text-xs text-muted mt-0.5">
                            {new Date(iv.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            {iv.locationOrLink ? ` • ${iv.locationOrLink}` : ''}
                          </div>
                        </Link>
                      ))}

                      {dueFollowUps.map((app) => (
                        <Link
                          key={app.id}
                          to="/career/jobs"
                          className="block rounded-xl border border-border bg-surface p-3.5 hover:border-primary/40 transition-colors"
                        >
                          <div className="flex items-center justify-between text-xs font-medium text-sky-700 dark:text-sky-400">
                            <span>Follow-up Reminder</span>
                            <span className="font-mono tabular-nums">{new Date(app.followUpAt).toLocaleDateString()}</span>
                          </div>
                          <div className="text-sm font-medium text-foreground mt-0.5 truncate">
                            {app.company} — {app.position}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>

                {/* Recent Career Activities */}
                <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-medium text-foreground flex items-center gap-2">
                      <Clock className="h-4 w-4 text-primary-text" />
                      Recent Activity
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
