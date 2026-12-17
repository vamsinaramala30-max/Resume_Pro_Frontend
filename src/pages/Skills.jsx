import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  UserCheck,
  FileText,
  Search,
  AlertTriangle,
  ArrowRight,
  Layers,
  Plus,
  Play,
  RotateCcw,
  Award,
  TrendingUp,
  History,
  Trash2,
  Compass,
  CheckCircle2,
  BarChart3,
  Check,
} from 'lucide-react';
import { PageShell, PageHeader } from '../components/layout/PageShell.jsx';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Input,
  Modal,
  PageSkeleton,
  EmptyState,
  ErrorState,
  SuccessBanner,
  SegmentedTabs,
  StaggerGrid,
  StaggerItem,
  SpatialTiltSurface,
  ScrollHairlineRule,
} from '../components/ui/index.jsx';
import AssessmentGateNotice from '../components/assessments/AssessmentGateNotice.jsx';
import {
  SkillScoresChart,
  DifficultyPerformanceChart,
  TopicMasteryChart,
  ScoreHistoryTrendChart,
} from '../components/assessments/AssessmentCharts.jsx';
import {
  apiGetAssessmentDashboard,
  apiGetAssessmentCatalog,
  apiGetAssessmentHistory,
  apiAddAssessmentSkills,
  apiRemovePendingAssessmentSkill,
  PROFICIENCY_META,
  REQUIREMENT_STATUS_META,
  formatDurationSeconds,
} from '../lib/apiAssessment.js';
import { apiGetCareerProfile } from '../lib/apiCareer.js';
import { apiGetMyResumes } from '../lib/apiResume.js';
import { collectSavedSkills, filterSkillGroups } from '../lib/skills/skillsHelpers.js';
import { classifyClientSkillEvidence, normalizeSkillToken } from '../lib/skills/skillEvidenceClient.js';
import { useAuth } from '../lib/authStore.js';
import { useToasts } from '../lib/toastStore.js';
import { useSeo } from '../lib/seo.js';

export default function Skills() {
  useSeo({
    title: 'Skill Assessments & Readiness | Resume PRO',
    description: 'Complete verified skill assessments, track topic mastery, manage skills, and view detailed reports.',
  });

  const navigate = useNavigate();
  const { token } = useAuth();
  const { addToast } = useToasts();

  const [activeTab, setActiveTab] = useState('assessments'); // 'assessments' | 'history' | 'inventory'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [migrationWarning, setMigrationWarning] = useState('');

  // Assessment Engine state
  const [dashboard, setDashboard] = useState(null);
  const [history, setHistory] = useState([]);
  const [catalog, setCatalog] = useState({ categories: [], skills: [] });

  // Add Skills modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [addSelectedIds, setAddSelectedIds] = useState([]);
  const [addingSkills, setAddingSkills] = useState(false);
  const [busySkillId, setBusySkillId] = useState(null);

  // Saved Profile & Resume inventory state (preserved cleanly)
  const [profile, setProfile] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadAll = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    setMigrationWarning('');

    try {
      const [dashOut, profOut, resOut] = await Promise.allSettled([
        apiGetAssessmentDashboard(),
        apiGetCareerProfile(),
        apiGetMyResumes({ token }),
      ]);

      const authErr = [dashOut, profOut, resOut].some(
        (r) => r.status === 'rejected' && r.reason?.status === 401
      );
      if (authErr) {
        navigate('/auth');
        return;
      }

      if (profOut.status === 'fulfilled') {
        setProfile(profOut.value?.profile || null);
      }
      if (resOut.status === 'fulfilled') {
        setResumes(Array.isArray(resOut.value) ? resOut.value : []);
      }

      if (dashOut.status === 'fulfilled') {
        setDashboard(dashOut.value);
        if (dashOut.value?.migrationRequired) {
          setMigrationWarning(
            'Skill Assessment Engine database tables are not migrated yet. Please run 010_skill_assessment_engine.sql and 011_seed_skill_catalog_and_questions.sql in Supabase to enable taking and saving assessments.'
          );
        }
        const [histOut, catOut] = await Promise.allSettled([
          apiGetAssessmentHistory(),
          apiGetAssessmentCatalog(),
        ]);
        if (histOut.status === 'fulfilled') {
          setHistory(histOut.value?.history || []);
        }
        if (catOut.status === 'fulfilled') {
          setCatalog({
            categories: catOut.value?.categories || [],
            skills: catOut.value?.skills || [],
          });
        }
      } else if (dashOut.reason?.code === 'ASSESSMENT_MIGRATION_REQUIRED') {
        setMigrationWarning(dashOut.reason.message);
      } else {
        setError(dashOut.reason?.message || 'Unable to load skill assessments right now.');
      }
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const inventorySummary = useMemo(
    () => collectSavedSkills({ profile, resumes }),
    [profile, resumes]
  );

  const filteredInventoryGroups = useMemo(
    () =>
      filterSkillGroups(inventorySummary.groups, {
        category: selectedCategory,
        query: searchQuery,
      }),
    [inventorySummary.groups, selectedCategory, searchQuery]
  );

  const clientSkillClassification = useMemo(
    () =>
      classifyClientSkillEvidence({
        profile,
        requirements: dashboard?.requirements || [],
        assessmentResults: dashboard?.recentResults || [],
        catalog: catalog.skills || [],
        backendSkillEvidence: dashboard?.skillEvidence || null,
      }),
    [profile, dashboard, catalog.skills]
  );

  const existingRequirementSkillIds = useMemo(
    () => new Set((dashboard?.requirements || []).map((r) => r.skillId)),
    [dashboard?.requirements]
  );

  const availableToAddSkills = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    return (catalog.skills || []).filter((s) => {
      if (existingRequirementSkillIds.has(s.id)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.categoryName?.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [catalog.skills, existingRequirementSkillIds, addSearch]);

  const handleAddSkills = async () => {
    if (addSelectedIds.length === 0) return;
    setAddingSkills(true);
    try {
      await apiAddAssessmentSkills({
        skillIds: addSelectedIds,
        targetDifficulty: dashboard?.onboarding?.preferredDifficulty || dashboard?.onboarding?.recommendedDifficulty || undefined,
        syncToCareerProfile: true,
      });
      addToast(
        'success',
        'Skills Added',
        `Added ${addSelectedIds.length} new skill assessment${addSelectedIds.length === 1 ? '' : 's'} without affecting your existing results.`
      );
      setAddModalOpen(false);
      setAddSelectedIds([]);
      setAddSearch('');
      loadAll();
    } catch (err) {
      addToast('error', 'Failed to Add Skills', err?.message || 'Unable to add selected skills.');
    } finally {
      setAddingSkills(false);
    }
  };

  const handleRemovePending = async (skillId, skillName) => {
    setBusySkillId(skillId);
    try {
      await apiRemovePendingAssessmentSkill(skillId);
      addToast('success', 'Removed Skill', `Removed ${skillName} from pending assessments.`);
      loadAll();
    } catch (err) {
      addToast('error', 'Cannot Remove Skill', err?.message || 'Unable to remove this skill.');
    } finally {
      setBusySkillId(null);
    }
  };

  const gate = dashboard?.gate || null;
  const summary = dashboard?.summary || {};
  const requirements = dashboard?.requirements || [];
  const activeAttempts = dashboard?.activeAttemptsBySkill || {};
  const charts = dashboard?.charts || {};

  return (
    <PageShell>
      <PageHeader
        eyebrow="Skill Assessment Engine"
        title="Skills & Readiness Dashboard"
        description="Complete independent skill assessments, review topic mastery, and manage verified skills across your career."
        primaryAction={
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <Button asChild variant="outline" size="sm" className="flex-1 sm:flex-none">
              <Link to="/skills/onboarding">
                <Compass className="mr-1.5 h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                {dashboard?.onboarding?.completed ? 'Career Onboarding' : 'Start Onboarding'}
              </Link>
            </Button>
            <Button
              type="button"
              size="sm"
              className="flex-1 sm:flex-none"
              onClick={() => setAddModalOpen(true)}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Add Skill
            </Button>
          </div>
        }
      />

      {migrationWarning && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-xs sm:text-sm text-foreground"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <p>{migrationWarning}</p>
        </div>
      )}

      {loading ? (
        <PageSkeleton cards={4} rows={2} />
      ) : error ? (
        <ErrorState title="Could not load skills dashboard" message={error} onRetry={loadAll} />
      ) : (
        <div className="space-y-6">
          {/* Gate Status Callout */}
          {gate && (!gate.unlocked || (gate.pendingSkills?.length || 0) > 0 || (gate.failedSkills?.length || 0) > 0) && (
            <AssessmentGateNotice gate={gate} variant="banner" showPendingWhenUnlocked />
          )}

          {gate?.unlocked && gate?.existingResumesCount === 0 && (
            <SuccessBanner
              title="Ready to Build Your First Resume"
              message="Your required skill assessment is complete. Jump into the Resume Studio whenever you are ready."
              action={
                <Button asChild size="sm">
                  <Link to="/builder" state={{ fresh: true }}>
                    <FileText className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Create First Resume
                  </Link>
                </Button>
              }
            />
          )}

          {/* Section Tabs */}
          <SegmentedTabs
            ariaLabel="Skills hub sections"
            value={activeTab}
            onChange={setActiveTab}
            className="bg-card shadow-card"
            tabs={[
              { id: 'assessments', label: `Assessments & Reports (${requirements.length})`, icon: BarChart3 },
              { id: 'history', label: `Attempt History (${history.length})`, icon: History },
              { id: 'inventory', label: `Profile & Resume Inventory (${inventorySummary.totalUniqueSkills})`, icon: Layers },
            ]}
          />

          {/* ==================== TAB 1: ASSESSMENTS & DASHBOARD ==================== */}
          {activeTab === 'assessments' && (
            <div className="space-y-6">
              {/* Architectural KPI Summary Ledger */}
              <StaggerGrid
                stagger={0.045}
                className="rounded-2xl border border-border bg-border shadow-card grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden"
              >
                <StaggerItem className="bg-card p-5 flex flex-col justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Selected Skills
                  </span>
                  <div className="text-2xl sm:text-3xl font-mono font-medium tabular-nums text-foreground">
                    {summary.completedCount ?? 0} / {summary.totalSelectedSkills ?? 0}
                  </div>
                  <p className="text-xs text-muted">
                    Completed &amp; passed independent assessments
                  </p>
                </StaggerItem>

                <StaggerItem className="bg-card p-5 flex flex-col justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Average Best Score
                  </span>
                  <div className="text-2xl sm:text-3xl font-mono font-medium tabular-nums text-primary-text">
                    {summary.averageBestScore !== null && summary.averageBestScore !== undefined
                      ? `${summary.averageBestScore}%`
                      : '—'}
                  </div>
                  <p className="text-xs text-muted">
                    {summary.assessedSkillsCount > 0
                      ? `Calculated across ${summary.assessedSkillsCount} assessed skill${summary.assessedSkillsCount === 1 ? '' : 's'}`
                      : 'No completed attempts yet'}
                  </p>
                </StaggerItem>

                <StaggerItem className="bg-card p-5 flex flex-col justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Overall Proficiency
                  </span>
                  <div className="font-display text-2xl sm:text-3xl font-normal text-foreground">
                    {summary.overallProficiency || 'Pending'}
                  </div>
                  <p className="text-xs text-muted">
                    Foundation · Developing · Proficient · Advanced
                  </p>
                </StaggerItem>

                <StaggerItem className="bg-card p-5 flex flex-col justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Pending / Retakes
                  </span>
                  <div className="text-2xl sm:text-3xl font-mono font-medium tabular-nums text-foreground">
                    {(summary.pendingCount ?? 0) + (summary.inProgressCount ?? 0) + (summary.failedCount ?? 0)}
                  </div>
                  <p className="text-xs text-muted">
                    {summary.failedCount > 0
                      ? `${summary.failedCount} need retake`
                      : 'Independent status per skill'}
                  </p>
                </StaggerItem>
              </StaggerGrid>

              {/* Career Onboarding Context Bar */}
              {dashboard?.onboarding?.completed ? (
                <Card>
                  <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="emerald" size="sm">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Onboarding Complete
                        </Badge>
                        {dashboard.onboarding.primaryTargetRole && (
                          <span className="text-sm font-bold text-foreground">
                            Target: {dashboard.onboarding.primaryTargetRole}
                          </span>
                        )}
                        {dashboard.onboarding.experienceLevel && (
                          <Badge variant="outline" size="sm" className="capitalize">
                            {dashboard.onboarding.experienceLevel} level
                          </Badge>
                        )}
                      </div>
                      {dashboard.onboarding.careerObjective && (
                        <p className="text-xs text-muted line-clamp-2 max-w-3xl">
                          {dashboard.onboarding.careerObjective}
                        </p>
                      )}
                    </div>
                    <Button asChild variant="outline" size="sm" className="shrink-0">
                      <Link to="/skills/onboarding">Update Career Goals</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <EmptyState
                  icon={Compass}
                  title="Start with Career Onboarding"
                  description="Set your career objective, target role, education, and experience level, and select technical & non-technical skills to generate your independent skill assessments."
                  action={
                    <Button asChild>
                      <Link to="/skills/onboarding">
                        <Compass className="mr-2 h-4 w-4" aria-hidden="true" />
                        Complete Career Onboarding
                      </Link>
                    </Button>
                  }
                />
              )}

              {/* Independent Skill Assessment Cards */}
              {requirements.length > 0 && (
                <div className="space-y-4">
                  <ScrollHairlineRule label="SKILL MODULES" meta={`${requirements.length} REGISTERED`} />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-normal text-foreground">
                      Your Skill Assessments
                    </h2>
                    <Button type="button" variant="outline" size="sm" onClick={() => setAddModalOpen(true)}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      Add Another Skill
                    </Button>
                  </div>

                  <StaggerGrid stagger={0.045} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {requirements.map((req) => {
                      const skill = req.skill;
                      if (!skill) return null;
                      const statusMeta = REQUIREMENT_STATUS_META[req.status] || REQUIREMENT_STATUS_META.pending;
                      const profMeta = req.bestProficiencyLevel
                        ? PROFICIENCY_META[req.bestProficiencyLevel]
                        : null;
                      const activeAtt = activeAttempts[req.skillId];

                      return (
                        <StaggerItem key={req.id} className="h-full">
                          <SpatialTiltSurface maxTilt={1.3} className="h-full">
                            <Card className="h-full flex flex-col justify-between border-t-2 border-t-primary/45">
                          <CardHeader className="pb-3 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <CardTitle className="text-base truncate">{skill.name}</CardTitle>
                                <CardDescription className="text-xs truncate">
                                  {skill.categoryName} · v{skill.assessmentVersion}
                                </CardDescription>
                              </div>
                              <Badge variant={statusMeta.variant} size="sm">
                                {statusMeta.label}
                              </Badge>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={skill.skillKind === 'non_technical' ? 'purple' : 'blue'} size="sm">
                                {skill.skillKind === 'non_technical' ? 'Non-Technical' : 'Technical'}
                              </Badge>
                              {profMeta && (
                                <Badge variant={profMeta.badgeVariant} size="sm">
                                  {req.bestProficiencyLevel} · {req.bestScorePercent}%
                                </Badge>
                              )}
                            </div>
                          </CardHeader>

                          <CardContent className="space-y-4">
                            <div className="text-xs text-muted space-y-1">
                              <div className="flex justify-between">
                                <span>Pass threshold:</span>
                                <span className="font-semibold text-foreground">{skill.passingScorePercent}%</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Time &amp; questions:</span>
                                <span className="font-semibold text-foreground">
                                  {formatDurationSeconds(skill.defaultTimeLimitSeconds)} · {skill.defaultQuestionCount}Q
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Attempts taken:</span>
                                <span className="font-semibold text-foreground">{req.attemptsCount}</span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/70">
                              {activeAtt ? (
                                <Button asChild size="sm" className="flex-1">
                                  <Link to={`/skills/attempt/${activeAtt.id}`}>
                                    <Play className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                                    Resume Attempt
                                  </Link>
                                </Button>
                              ) : (
                                <Button asChild size="sm" className="flex-1">
                                  <Link to={`/skills/assess/${skill.id}`}>
                                    {req.attemptsCount > 0 ? (
                                      <>
                                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                                        Retake
                                      </>
                                    ) : (
                                      <>
                                        <Play className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                                        Start Assessment
                                      </>
                                    )}
                                  </Link>
                                </Button>
                              )}

                              {req.latestAttemptId && req.attemptsCount > 0 && (
                                <Button asChild variant="outline" size="sm">
                                  <Link to={`/skills/results/${req.bestAttemptId || req.latestAttemptId}`}>
                                    Report
                                  </Link>
                                </Button>
                              )}

                              {req.attemptsCount === 0 && !activeAtt && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  disabled={busySkillId === skill.id}
                                  onClick={() => handleRemovePending(skill.id, skill.name)}
                                  aria-label={`Remove pending ${skill.name}`}
                                  title="Remove pending skill"
                                  className="h-9 w-9 text-error hover:bg-error/10"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                          </SpatialTiltSurface>
                        </StaggerItem>
                      );
                    })}
                  </StaggerGrid>
                </div>
              )}

              {/* Performance Analytics & Charts */}
              <div className="grid lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-primary-text" aria-hidden="true" />
                      Skill Proficiency Breakdown
                    </CardTitle>
                    <CardDescription>
                      Best verified scores across your assessed skills.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <SkillScoresChart items={charts.skillScores || []} />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-primary-text" aria-hidden="true" />
                      Score Progression Over Attempts
                    </CardTitle>
                    <CardDescription>
                      Real chronological progression across submitted attempts.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ScoreHistoryTrendChart items={charts.scoreHistory || []} />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Performance by Difficulty Tier</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <DifficultyPerformanceChart items={charts.difficultyPerformance || []} />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Topic Mastery Snapshot</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <TopicMasteryChart items={charts.topicMastery || []} />
                  </CardContent>
                </Card>
              </div>

              {/* Strongest Areas & Improvement Focus */}
              {(dashboard?.strongestAreas?.length > 0 || dashboard?.improvementAreas?.length > 0) && (
                <div className="grid lg:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Award className="h-4 w-4 text-success" aria-hidden="true" />
                        Strongest Assessed Areas
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {dashboard.strongestAreas.length === 0 ? (
                        <p className="text-xs text-muted">
                          Score 70%+ in a topic to surface your strongest verified domains here.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {dashboard.strongestAreas.map((area) => (
                            <div
                              key={`${area.skillId}:${area.topicSlug}`}
                              className="flex items-center justify-between rounded-xl border border-success/25 bg-success/10 px-3.5 py-2.5 text-xs"
                            >
                              <div>
                                <span className="font-bold text-foreground">{area.topicName}</span>
                                <span className="ml-1.5 text-muted">· {area.skillName}</span>
                              </div>
                              <strong className="text-success tabular-nums">{area.scorePercent}%</strong>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                        Priority Improvement Topics
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {dashboard.improvementAreas.length === 0 ? (
                        <p className="text-xs text-muted">
                          All assessed topics are currently performing at 70% or higher.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {dashboard.improvementAreas.map((area) => (
                            <div
                              key={`${area.skillId}:${area.topicSlug}`}
                              className="flex items-center justify-between rounded-xl border border-warning/25 bg-warning/10 px-3.5 py-2.5 text-xs"
                            >
                              <div>
                                <span className="font-bold text-foreground">{area.topicName}</span>
                                <span className="ml-1.5 text-muted">· {area.skillName}</span>
                              </div>
                              <strong className="text-warning tabular-nums">{area.scorePercent}%</strong>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Actionable Career & Learning Recommendations */}
              {Array.isArray(dashboard?.recommendations) && dashboard.recommendations.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Compass className="h-4 w-4 text-primary-text" aria-hidden="true" />
                      Recommended Skills, Topics &amp; Next Steps
                    </CardTitle>
                    <CardDescription>
                      Generated transparently from your assessment accuracy, weak topics, career profile, and saved resumes.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 gap-3">
                      {dashboard.recommendations.map((rec) => (
                        <div
                          key={rec.id}
                          className="rounded-2xl border border-border bg-surface-elevated p-4 flex flex-col justify-between gap-2.5"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <Badge
                                variant={rec.priority === 'high' ? 'gold' : 'default'}
                                size="sm"
                              >
                                {rec.priority} priority
                              </Badge>
                              {rec.category && (
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                  {String(rec.category).replace(/_/g, ' ')}
                                </span>
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-foreground">{rec.title}</h4>
                            <p className="text-xs text-muted leading-relaxed">{rec.description}</p>
                            {rec.whyRecommended && (
                              <p className="text-[11px] text-muted/80 italic">Why: {rec.whyRecommended}</p>
                            )}
                          </div>
                          {rec.actionPath && (
                            <Link
                              to={rec.actionPath}
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-text hover:underline w-fit"
                            >
                              {rec.actionLabel || 'Take Action'} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* ==================== TAB 2: ATTEMPT HISTORY ==================== */}
          {activeTab === 'history' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Assessment History</CardTitle>
                <CardDescription>
                  Complete audit trail of all started, in-progress, and submitted skill assessments.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {history.length === 0 ? (
                  <EmptyState
                    icon={History}
                    title="No assessment attempts yet"
                    description="Select a skill and complete your first assessment to build your verified history."
                  />
                ) : (
                  <div className="space-y-3">
                    {history.map((item) => (
                      <div
                        key={item.attemptId}
                        className="rounded-2xl border border-border bg-surface/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-foreground">{item.skillName}</span>
                            <Badge variant="outline" size="sm" className="capitalize">
                              {item.difficultyMode} · #{item.attemptNumber}
                            </Badge>
                            <Badge variant="gold" size="sm">
                              v{item.assessmentVersion}
                            </Badge>
                            {item.result ? (
                              <Badge variant={item.result.passed ? 'emerald' : 'red'} size="sm">
                                {item.result.scorePercent}% · {item.result.proficiencyLevel}
                              </Badge>
                            ) : (
                              <Badge variant="blue" size="sm" className="capitalize">
                                {item.status.replace('_', ' ')}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted">
                            Started {new Date(item.startedAt).toLocaleString()}
                            {item.submittedAt ? ` · Submitted ${new Date(item.submittedAt).toLocaleString()}` : ''}
                            {item.durationSeconds ? ` · Duration ${formatDurationSeconds(item.durationSeconds)}` : ''}
                          </p>
                        </div>

                        <div className="shrink-0">
                          {item.status === 'submitted' && item.result ? (
                            <Button asChild variant="outline" size="sm">
                              <Link to={`/skills/results/${item.attemptId}`}>
                                View Report <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            </Button>
                          ) : item.status === 'in_progress' ? (
                            <Button asChild size="sm">
                              <Link to={`/skills/attempt/${item.attemptId}`}>
                                Resume <Play className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* ==================== TAB 3: SAVED PROFILE & RESUME INVENTORY ==================== */}
          {activeTab === 'inventory' && (
            <div className="space-y-6">
              {inventorySummary.totalUniqueSkills === 0 ? (
                <EmptyState
                  icon={Sparkles}
                  title="No skills saved in Career Profile or resumes yet"
                  description="Add skills in your Career Profile or complete Career Onboarding to sync them automatically."
                  action={
                    <Button asChild>
                      <Link to="/career/profile">
                        <UserCheck className="mr-2 h-4 w-4" aria-hidden="true" />
                        Manage Profile Skills
                      </Link>
                    </Button>
                  }
                />
              ) : (
                <Card>
                  <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">Saved Profile &amp; Resume Inventory</CardTitle>
                      <CardDescription>
                        Combined deduplicated skills from your Career Profile ({inventorySummary.profileSkillCount}) and saved resumes ({inventorySummary.resumeSkillCount}).
                      </CardDescription>
                    </div>
                    <div className="w-full sm:w-72 relative">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" aria-hidden="true" />
                      <Input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search saved skills..."
                        aria-label="Search saved skills"
                        className="pl-10"
                      />
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-5">
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter skills by category">
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('all')}
                        className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold border transition ${
                          selectedCategory === 'all'
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-surface text-muted border-border hover:text-foreground'
                        }`}
                      >
                        All Categories ({inventorySummary.groups.length})
                      </button>
                      {inventorySummary.groups.map((group) => (
                        <button
                          key={group.category}
                          type="button"
                          onClick={() => setSelectedCategory(group.category)}
                          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold border transition ${
                            selectedCategory.toLowerCase() === group.category.toLowerCase()
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-surface text-muted border-border hover:text-foreground'
                          }`}
                        >
                          {group.category} ({group.items.length})
                        </button>
                      ))}
                    </div>

                    <div className="grid sm:grid-cols-4 gap-3 rounded-2xl border border-border bg-surface-elevated p-3.5 text-xs">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Assessed</div>
                        <div className="text-base font-extrabold text-foreground mt-0.5">
                          {clientSkillClassification.assessed.length}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">Pending Assessment</div>
                        <div className="text-base font-extrabold text-foreground mt-0.5">
                          {clientSkillClassification.pendingAssessment.length}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400">Exp / Project Backed</div>
                        <div className="text-base font-extrabold text-foreground mt-0.5">
                          {new Set([
                            ...clientSkillClassification.experienceSupported.map((s) => s.key),
                            ...clientSkillClassification.projectSupported.map((s) => s.key),
                          ]).size}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-muted">Self-Reported</div>
                        <div className="text-base font-extrabold text-foreground mt-0.5">
                          {clientSkillClassification.selfReported.length}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {filteredInventoryGroups.map((group) => (
                        <section
                          key={group.category}
                          className="rounded-2xl border border-border bg-surface/60 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-foreground">{group.category}</h3>
                            <Badge variant="default" size="sm">
                              {group.items.length} {group.items.length === 1 ? 'skill' : 'skills'}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {group.items.map((item) => {
                              const ev = clientSkillClassification.byKey.get(normalizeSkillToken(item.name));
                              return (
                                <span
                                  key={`${group.category}-${item.name}`}
                                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-elevation-1"
                                >
                                  <span>{item.name}</span>
                                  {ev?.isAssessed ? (
                                    <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                                      Assessed {ev.bestScorePercent ?? ''}%
                                    </span>
                                  ) : ev?.isFailedAssessment ? (
                                    <span className="rounded-md bg-error/15 border border-error/30 px-1.5 py-0.5 text-[10px] font-bold text-error">
                                      Retake Needed
                                    </span>
                                  ) : ev?.isPendingAssessment ? (
                                    <span className="rounded-md bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">
                                      Pending Assessment
                                    </span>
                                  ) : (
                                    <span className="rounded-md bg-surface-elevated border border-border px-1.5 py-0.5 text-[10px] text-muted">
                                      Self-Reported
                                    </span>
                                  )}
                                  {ev?.isExperienceSupported && (
                                    <span className="rounded-md bg-sky-500/15 border border-sky-500/30 px-1.5 py-0.5 text-[10px] font-bold text-sky-400">
                                      Experience
                                    </span>
                                  )}
                                  {ev?.isProjectSupported && (
                                    <span className="rounded-md bg-violet-500/15 border border-violet-500/30 px-1.5 py-0.5 text-[10px] font-bold text-violet-300">
                                      Project
                                    </span>
                                  )}
                                  <span className="text-[11px] text-muted">
                                    {item.inProfile && item.resumeTitles.length > 0
                                      ? 'Profile & Resume'
                                      : item.inProfile
                                        ? 'Profile'
                                        : 'Resume'}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        </section>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add Additional Skills Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New Skill Assessments"
        description="Adding new skills creates independent pending assessments without invalidating any completed results."
        size="lg"
        footer={
          <>
            <Button type="button" variant="outline" size="sm" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={addSelectedIds.length === 0}
              isLoading={addingSkills}
              onClick={handleAddSkills}
            >
              Add {addSelectedIds.length || ''} Skill{addSelectedIds.length === 1 ? '' : 's'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            type="search"
            value={addSearch}
            onChange={(e) => setAddSearch(e.target.value)}
            placeholder="Search Python, React, SQL, UI/UX, Communication..."
            aria-label="Search catalog skills to add"
          />

          {availableToAddSkills.length === 0 ? (
            <p className="text-sm text-muted text-center py-6">
              {catalog.skills.length === 0
                ? 'Skill catalog unavailable.'
                : 'You have already added all matching skills from the catalog!'}
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
              {availableToAddSkills.map((skill) => {
                const picked = addSelectedIds.includes(skill.id);
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() =>
                      setAddSelectedIds((prev) =>
                        prev.includes(skill.id)
                          ? prev.filter((id) => id !== skill.id)
                          : prev.length < 12
                            ? [...prev, skill.id]
                            : prev
                      )
                    }
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition ${
                      picked
                        ? 'border-primary bg-primary/10'
                        : 'border-border bg-surface hover:bg-surface-hover'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground">{skill.name}</div>
                      <div className="text-[11px] text-muted">{skill.categoryName}</div>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                        picked ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    </PageShell>
  );
}
