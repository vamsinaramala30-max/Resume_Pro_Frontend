import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Clock,
  Flag,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Save,
  Send,
  LayoutGrid,
  Play,
  ArrowLeft,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { PageShell } from '../../components/layout/PageShell.jsx';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Modal,
  PageSkeleton,
  ErrorState,
} from '../../components/ui/index.jsx';
import QuestionRenderer from '../../components/assessments/QuestionRenderer.jsx';
import {
  apiGetAssessmentDashboard,
  apiStartSkillAssessment,
  apiGetAssessmentAttempt,
  apiSaveAssessmentAnswers,
  apiSubmitAssessmentAttempt,
  DIFFICULTY_OPTIONS,
  recommendDifficultyForExperience,
  formatDurationSeconds,
} from '../../lib/apiAssessment.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';
import { useSeo } from '../../lib/seo.js';

function isQuestionAnswered(question, answerEntry) {
  if (!question || !answerEntry?.answerPayload) return false;
  const p = answerEntry.answerPayload;
  const fmt = question.responseFormat;
  if (fmt === 'multi_choice') return Array.isArray(p.selectedOptionIds) && p.selectedOptionIds.length > 0;
  if (fmt === 'code') {
    const code = String(p.code ?? '').trim();
    const starter = String(question.codeSnippet ?? '').trim();
    return Boolean(code) && code !== starter;
  }
  if (fmt === 'written_explanation') return Boolean(String(p.text ?? '').trim());
  return Boolean(String(p.selectedOptionId ?? '').trim());
}

export default function AssessmentRunner() {
  const { skillId, attemptId: routeAttemptId } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();
  const { addToast } = useToasts();

  useSeo({
    title: 'Skill Assessment | Resume PRO',
    description: 'Complete your interactive skill assessment with progress saving and instant backend scoring.',
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Setup / Instructions stage before starting (when entering via /skills/assess/:skillId)
  const [skillMeta, setSkillMeta] = useState(null);
  const [difficultyProgress, setDifficultyProgress] = useState(null);
  const [recommendedNextLevel, setRecommendedNextLevel] = useState('beginner');
  const [activeResumeAttempt, setActiveResumeAttempt] = useState(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState('beginner');
  const [starting, setStarting] = useState(false);

  // Active Attempt stage
  const [session, setSession] = useState(null); // { attempt, skill, instructions, questions }
  const [answersMap, setAnswersMap] = useState({}); // { [questionId]: { answerPayload, isFlagged, timeSpentSeconds } }
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const dirtyQueueRef = useRef(new Set());
  const answersMapRef = useRef(answersMap);
  answersMapRef.current = answersMap;
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const autoSubmittedRef = useRef(false);

  const hydrateAttemptSession = useCallback((res) => {
    setSession({
      attempt: res.attempt,
      skill: res.skill,
      instructions: res.instructions,
      questions: res.questions || [],
    });
    setAnswersMap(res.savedAnswers || {});
    setCurrentIndex(res.attempt?.currentQuestionIndex || 0);
    setRemainingSeconds(res.attempt?.remainingSeconds ?? null);
    dirtyQueueRef.current.clear();
    autoSubmittedRef.current = false;
  }, []);

  const loadInitial = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (routeAttemptId) {
        const res = await apiGetAssessmentAttempt(routeAttemptId);
        if (res.redirectToResult) {
          navigate(`/skills/results/${routeAttemptId}`, { replace: true });
          return;
        }
        hydrateAttemptSession(res);
      } else if (skillId) {
        const dash = await apiGetAssessmentDashboard();
        const req = (dash.requirements || []).find((r) => r.skillId === skillId);
        const activeAtt = dash.activeAttemptsBySkill?.[skillId] || null;
        if (req?.skill) {
          setSkillMeta(req.skill);
          setDifficultyProgress(req.difficultyProgress || null);
          setRecommendedNextLevel(req.recommendedNextLevel || 'beginner');
          setSelectedDifficulty(
            activeAtt?.difficultyMode ||
              req.targetDifficulty ||
              dash?.onboarding?.preferredDifficulty ||
              dash?.onboarding?.recommendedDifficulty ||
              recommendDifficultyForExperience(dash?.onboarding?.experienceLevel || '')
          );
        } else {
          // Load catalog fallback if user navigated directly to a skillId
          const { apiGetAssessmentCatalog } = await import('../../lib/apiAssessment.js');
          const cat = await apiGetAssessmentCatalog();
          const found = (cat.skills || []).find((s) => s.id === skillId);
          if (!found) {
            setError('Requested skill was not found in the catalog.');
            return;
          }
          setSkillMeta(found);
          setDifficultyProgress(null);
          setRecommendedNextLevel(
            dash?.onboarding?.preferredDifficulty ||
              dash?.onboarding?.recommendedDifficulty ||
              recommendDifficultyForExperience(dash?.onboarding?.experienceLevel || '')
          );
          setSelectedDifficulty(
            activeAtt?.difficultyMode ||
              dash?.onboarding?.preferredDifficulty ||
              dash?.onboarding?.recommendedDifficulty ||
              recommendDifficultyForExperience(dash?.onboarding?.experienceLevel || '')
          );
        }
        setActiveResumeAttempt(activeAtt);
      }
    } catch (err) {
      if (err?.status === 401) navigate('/auth');
      else setError(err?.message || 'Unable to load assessment.');
    } finally {
      setLoading(false);
    }
  }, [token, navigate, routeAttemptId, skillId, hydrateAttemptSession]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleStartOrResume = async (forceNew = false) => {
    if (!skillId) return;
    setStarting(true);
    try {
      const res = await apiStartSkillAssessment(skillId, {
        difficultyMode: selectedDifficulty,
        forceNew: Boolean(forceNew),
        abandonActive: Boolean(forceNew),
      });
      hydrateAttemptSession(res);
      if (res?.attempt?.id && !routeAttemptId) {
        navigate(`/skills/attempt/${res.attempt.id}`, { replace: true });
      }
      if (res.resumed) {
        addToast('info', 'Attempt Resumed', 'Restored your saved answers and remaining timer.');
      }
    } catch (err) {
      if (err?.code === 'ACTIVE_ATTEMPT_DIFFERENT_DIFFICULTY') {
        addToast(
          'warning',
          'Active Attempt Exists',
          err?.message || 'Resume your active attempt or click "Start Selected Difficulty" to switch safely.'
        );
      } else {
        addToast('error', 'Cannot Start Assessment', err?.message || 'Unable to start assessment.');
      }
    } finally {
      setStarting(false);
    }
  };

  const flushDirtyAnswers = useCallback(async (forceIndex = null) => {
    const activeSession = sessionRef.current;
    if (!activeSession?.attempt?.id) return;
    const dirtyQids = Array.from(dirtyQueueRef.current);
    if (dirtyQids.length === 0 && forceIndex === null) return;

    const answersToSave = dirtyQids.map((qid) => {
      const entry = answersMapRef.current[qid] || {};
      return {
        questionId: qid,
        answerPayload: entry.answerPayload || {},
        isFlagged: Boolean(entry.isFlagged),
        timeSpentSeconds: Number(entry.timeSpentSeconds || 0),
      };
    });

    setSaveStatus('saving');
    try {
      const res = await apiSaveAssessmentAnswers(activeSession.attempt.id, {
        currentQuestionIndex: forceIndex !== null ? forceIndex : currentIndexRef.current,
        answers: answersToSave,
      });
      for (const qid of dirtyQids) {
        dirtyQueueRef.current.delete(qid);
      }
      if (res?.remainingSeconds !== undefined && res?.remainingSeconds !== null) {
        setRemainingSeconds(res.remainingSeconds);
      }
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  }, []);

  // Debounced auto-save whenever answersMap changes
  useEffect(() => {
    if (!session?.attempt?.id) return undefined;
    if (dirtyQueueRef.current.size === 0) return undefined;
    const timer = window.setTimeout(() => {
      flushDirtyAnswers();
    }, 800);
    return () => window.clearTimeout(timer);
  }, [answersMap, session?.attempt?.id, flushDirtyAnswers]);

  const executeSubmit = useCallback(async (isAutoTimeout = false) => {
    const activeSession = sessionRef.current;
    if (!activeSession?.attempt?.id || submitting) return;
    setSubmitting(true);
    setConfirmSubmitOpen(false);
    try {
      const allAnswers = (activeSession.questions || [])
        .map((q) => {
          const entry = answersMapRef.current[q.questionId];
          if (!entry) return null;
          return {
            questionId: q.questionId,
            answerPayload: entry.answerPayload || {},
            isFlagged: Boolean(entry.isFlagged),
            timeSpentSeconds: Number(entry.timeSpentSeconds || 0),
          };
        })
        .filter(Boolean);

      const res = await apiSubmitAssessmentAttempt(activeSession.attempt.id, {
        currentQuestionIndex: currentIndexRef.current,
        answers: allAnswers,
      });

      dirtyQueueRef.current.clear();
      addToast(
        'success',
        isAutoTimeout ? 'Time Expired — Submitted' : 'Assessment Submitted',
        `Scored ${res.result?.scorePercent ?? 0}% (${res.result?.proficiencyLevel || 'Evaluated'}).`
      );
      navigate(`/skills/results/${activeSession.attempt.id}`, { replace: true });
    } catch (err) {
      addToast('error', 'Submission Failed', err?.message || 'Unable to submit assessment.');
      setSubmitting(false);
    }
  }, [submitting, addToast, navigate]);

  // Warn before accidental navigation/tab close while unsaved answers exist or attempt is active
  useEffect(() => {
    if (!session?.attempt?.id || session?.attempt?.status !== 'in_progress' || submitting) {
      return undefined;
    }
    const handleBeforeUnload = (e) => {
      if (dirtyQueueRef.current.size > 0) {
        flushDirtyAnswers();
      }
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [session?.attempt?.id, session?.attempt?.status, submitting, flushDirtyAnswers]);

  // Accessible keyboard navigation (Alt+Left / Alt+Right) when not editing text
  useEffect(() => {
    const qList = sessionRef.current?.questions || [];
    if (!session?.attempt?.id || qList.length === 0) return undefined;
    const handleKey = (e) => {
      if (!e.altKey) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevIdx = Math.max(0, currentIndexRef.current - 1);
        setCurrentIndex(prevIdx);
        flushDirtyAnswers(prevIdx);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextIdx = Math.min(qList.length - 1, currentIndexRef.current + 1);
        setCurrentIndex(nextIdx);
        flushDirtyAnswers(nextIdx);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [session?.attempt?.id, flushDirtyAnswers]);

  // Live countdown timer + per-second time tracking
  useEffect(() => {
    if (!session?.attempt?.id) return undefined;

    const interval = window.setInterval(() => {
      const currentQ = sessionRef.current?.questions?.[currentIndexRef.current];
      if (currentQ) {
        setAnswersMap((prev) => {
          const cur = prev[currentQ.questionId] || { answerPayload: {}, isFlagged: false, timeSpentSeconds: 0 };
          return {
            ...prev,
            [currentQ.questionId]: {
              ...cur,
              timeSpentSeconds: (cur.timeSpentSeconds || 0) + 1,
            },
          };
        });
      }

      setRemainingSeconds((prev) => {
        if (prev === null || prev === undefined) return prev;
        if (prev <= 1) {
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            executeSubmit(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [session?.attempt?.id, executeSubmit]);

  const questions = useMemo(() => session?.questions || [], [session?.questions]);
  const currentQuestion = questions[currentIndex] || null;
  const currentAnswer = currentQuestion ? answersMap[currentQuestion.questionId] || {} : {};

  const stats = useMemo(() => {
    let answered = 0;
    let flagged = 0;
    for (const q of questions) {
      const entry = answersMap[q.questionId];
      if (isQuestionAnswered(q, entry)) answered += 1;
      if (entry?.isFlagged) flagged += 1;
    }
    return {
      total: questions.length,
      answered,
      unanswered: Math.max(0, questions.length - answered),
      flagged,
      percent: questions.length ? Math.round((answered / questions.length) * 100) : 0,
    };
  }, [questions, answersMap]);

  const updateCurrentAnswer = (nextAnswerPayload) => {
    if (!currentQuestion) return;
    const qid = currentQuestion.questionId;
    dirtyQueueRef.current.add(qid);
    setAnswersMap((prev) => {
      const cur = prev[qid] || { answerPayload: {}, isFlagged: false, timeSpentSeconds: 0 };
      return {
        ...prev,
        [qid]: {
          ...cur,
          answerPayload: nextAnswerPayload,
        },
      };
    });
  };

  const toggleFlagCurrent = () => {
    if (!currentQuestion) return;
    const qid = currentQuestion.questionId;
    dirtyQueueRef.current.add(qid);
    setAnswersMap((prev) => {
      const cur = prev[qid] || { answerPayload: {}, isFlagged: false, timeSpentSeconds: 0 };
      return {
        ...prev,
        [qid]: {
          ...cur,
          isFlagged: !cur.isFlagged,
        },
      };
    });
  };

  const goToQuestion = (nextIdx) => {
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    setCurrentIndex(nextIdx);
    setMobileNavOpen(false);
    flushDirtyAnswers(nextIdx);
  };

  if (loading) {
    return (
      <PageShell>
        <PageSkeleton cards={2} rows={1} />
      </PageShell>
    );
  }

  if (error) {
    return (
      <PageShell>
        <ErrorState title="Assessment Unavailable" message={error} onRetry={loadInitial} />
      </PageShell>
    );
  }

  // ==================== STAGE 1: INSTRUCTIONS & DIFFICULTY SELECTOR ====================
  if (!session && skillMeta) {
    return (
      <PageShell maxWidth="max-w-4xl">
        <div className="mb-4">
          <Button asChild variant="ghost" size="sm">
            <Link to="/skills">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Back to Skill Assessments
            </Link>
          </Button>
        </div>

        <Card className="border-primary/25 shadow-card-hover">
          <CardHeader className="space-y-3 border-b border-border pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="gold" size="sm">
                Independent Skill Assessment
              </Badge>
              <Badge variant="outline" size="sm">
                v{skillMeta.assessmentVersion || 1}
              </Badge>
              {skillMeta.categoryName && (
                <Badge variant="blue" size="sm">
                  {skillMeta.categoryName}
                </Badge>
              )}
            </div>
            <CardTitle className="font-display text-2xl sm:text-3xl font-normal">
              {skillMeta.name} Assessment
            </CardTitle>
            <CardDescription className="text-sm sm:text-base">
              {skillMeta.description}
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-6 space-y-6">
            {activeResumeAttempt && (
              <div
                role="status"
                className="rounded-2xl border border-info/30 bg-info/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-bold text-foreground">
                    Interrupted Attempt Found
                  </p>
                  <p className="text-xs text-muted">
                    You have an in-progress {activeResumeAttempt.difficultyMode} attempt ({activeResumeAttempt.questionCount} questions
                    {activeResumeAttempt.remainingSeconds !== null
                      ? ` · ${formatDurationSeconds(activeResumeAttempt.remainingSeconds)} remaining`
                      : ''}
                    ). Resume seamlessly where you left off.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => navigate(`/skills/attempt/${activeResumeAttempt.id}`)}
                >
                  Resume Attempt
                </Button>
              </div>
            )}

            {/* Assessment Specs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-border bg-surface p-3.5">
                <div className="text-xs font-medium text-muted">Questions</div>
                <div className="text-lg font-mono font-medium tabular-nums text-foreground mt-0.5">
                  {selectedDifficulty === 'comprehensive'
                    ? `${skillMeta.defaultQuestionCount || 8} Mixed`
                    : `${Math.min(10, skillMeta.defaultQuestionCount || 8)} ${selectedDifficulty}`}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3.5">
                <div className="text-xs font-medium text-muted">Time Limit</div>
                <div className="text-lg font-mono font-medium tabular-nums text-foreground mt-0.5">
                  {skillMeta.defaultTimeLimitSeconds
                    ? formatDurationSeconds(skillMeta.defaultTimeLimitSeconds)
                    : 'Untimed'}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl border border-border bg-surface p-3.5">
                <div className="text-xs font-medium text-muted">Passing Threshold</div>
                <div className="text-lg font-mono font-medium tabular-nums text-primary-text mt-0.5">
                  {skillMeta.passingScorePercent || 50}%+
                </div>
              </div>
            </div>

            {/* Topics Covered */}
            {Array.isArray(skillMeta.topics) && skillMeta.topics.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Topics Evaluated
                </h2>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {skillMeta.topics.map((t) => (
                    <div
                      key={t.slug}
                      className="rounded-xl border border-border bg-surface/70 p-3 space-y-1"
                    >
                      <div className="text-xs font-bold text-foreground">{t.name}</div>
                      {t.description && (
                        <div className="text-[11px] text-muted leading-snug">{t.description}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Difficulty Selection + Independent Per-Difficulty Progress */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Choose Difficulty Mode
                </h2>
                {recommendedNextLevel && (
                  <span className="text-[11px] font-semibold text-primary-text capitalize">
                    Recommended next level: {recommendedNextLevel}
                  </span>
                )}
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {DIFFICULTY_OPTIONS.map((opt) => {
                  const active = selectedDifficulty === opt.value;
                  const dp = difficultyProgress?.[opt.value] || null;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSelectedDifficulty(opt.value)}
                      aria-pressed={active}
                      className={`rounded-xl border p-3.5 text-left transition space-y-1.5 ${
                        active
                          ? 'border-primary bg-primary/10 shadow-sm'
                          : 'border-border bg-surface hover:bg-surface-hover'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-foreground">{opt.label}</span>
                        <div className="flex items-center gap-1.5">
                          {recommendedNextLevel === opt.value && (
                            <Badge variant="gold" size="sm">Recommended</Badge>
                          )}
                          {dp && dp.attemptsCount > 0 ? (
                            <Badge variant={dp.passed ? 'emerald' : 'amber'} size="sm">
                              {dp.passed ? `Passed · Best ${dp.bestScorePercent}%` : `Best ${dp.bestScorePercent}%`}
                            </Badge>
                          ) : (
                            <Badge variant="outline" size="sm">Not attempted</Badge>
                          )}
                        </div>
                      </div>
                      <div className="text-[11px] text-muted">{opt.description}</div>
                      {dp && dp.attemptsCount > 0 && (
                        <div className="text-[11px] text-muted pt-1 border-t border-border/60 flex flex-wrap gap-3 tabular-nums">
                          <span>Attempts: <strong className="text-foreground">{dp.attemptsCount}</strong></span>
                          <span>Latest: <strong className="text-foreground">{dp.latestScorePercent}%</strong></span>
                          <span>Best: <strong className="text-foreground">{dp.bestScorePercent}%</strong></span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rules */}
            <div className="rounded-2xl border border-border bg-surface/60 p-4 space-y-2 text-xs text-muted">
              <div className="font-bold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary-text" aria-hidden="true" />
                Assessment Rules &amp; Integrity
              </div>
              <ul className="list-disc pl-5 space-y-1">
                <li>Duration &amp; auto-save: Your countdown runs server-side with continuous auto-save so interrupted sessions resume cleanly without losing answers.</li>
                <li>Scoring rules: Passing requires {skillMeta.passingScorePercent || 50}%+. Multi-select awards partial credit minus wrong-choice penalties; practical questions are graded deterministically against rubric criteria (no unmodified starter templates).</li>
                <li>Exam integrity: AI chat assistance is disabled during active attempts. Use Alt+Left / Alt+Right or the navigator to switch questions anytime before submitting.</li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Button asChild variant="outline">
                <Link to="/skills">Cancel</Link>
              </Button>
              {activeResumeAttempt && selectedDifficulty !== activeResumeAttempt.difficultyMode && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate(`/skills/attempt/${activeResumeAttempt.id}`)}
                >
                  Resume {activeResumeAttempt.difficultyMode}
                </Button>
              )}
              <Button
                type="button"
                isLoading={starting}
                onClick={() =>
                  handleStartOrResume(
                    Boolean(activeResumeAttempt && selectedDifficulty !== activeResumeAttempt.difficultyMode)
                  )
                }
                size="lg"
              >
                <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                {activeResumeAttempt && selectedDifficulty === activeResumeAttempt.difficultyMode
                  ? 'Resume Assessment'
                  : activeResumeAttempt && selectedDifficulty !== activeResumeAttempt.difficultyMode
                    ? `Abandon ${activeResumeAttempt.difficultyMode} & Start ${selectedDifficulty}`
                    : `Start ${selectedDifficulty} Assessment`}
              </Button>
            </div>
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  // ==================== STAGE 2: ACTIVE ASSESSMENT PLAYER ====================
  if (!session || !currentQuestion) {
    return (
      <PageShell>
        <ErrorState title="No active questions" message="Unable to load questions for this attempt." onRetry={loadInitial} />
      </PageShell>
    );
  }

  const lowTime = remainingSeconds !== null && remainingSeconds <= 120;
  const criticalTime = remainingSeconds !== null && remainingSeconds <= 30;

  return (
    <PageShell>
      {/* Top Assessment Control Header */}
      <div className="rounded-2xl border border-border bg-card p-3.5 sm:p-4 shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-extrabold text-foreground truncate">
                {session.skill?.name} Assessment
              </h1>
              <Badge variant="outline" size="sm" className="capitalize">
                {session.attempt?.difficultyMode}
              </Badge>
              <Badge variant="gold" size="sm">
                v{session.attempt?.assessmentVersion}
              </Badge>
            </div>
            <p className="text-xs text-muted mt-0.5">
              Question {currentIndex + 1} of {stats.total} · {stats.answered} answered
              {stats.flagged > 0 ? ` · ${stats.flagged} flagged` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Save State */}
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-2.5 py-1.5 text-[11px] font-semibold text-muted"
            >
              {saveStatus === 'saving' ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Saving...
                </>
              ) : saveStatus === 'error' ? (
                <>
                  <AlertTriangle className="h-3 w-3 text-warning" aria-hidden="true" /> Retry save
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3 text-success" aria-hidden="true" /> Auto-saved
                </>
              )}
            </span>

            {/* Countdown Timer */}
            {remainingSeconds !== null && (
              <span
                role="timer"
                aria-live={criticalTime ? 'assertive' : 'off'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-mono font-medium tabular-nums ${
                  criticalTime
                    ? 'border-error/60 bg-error/15 text-error'
                    : lowTime
                      ? 'border-warning/50 bg-warning/15 text-warning'
                      : 'border-border bg-surface text-foreground'
                }`}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDurationSeconds(remainingSeconds)}
              </span>
            )}

            {/* Mobile Question Navigator Drawer Trigger */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
            >
              <LayoutGrid className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Navigator ({stats.answered}/{stats.total})
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => setConfirmSubmitOpen(true)}
              isLoading={submitting}
            >
              <Send className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Submit
            </Button>
          </div>
        </div>

        {/* Progress Bar */}
        <div
          className="h-2 w-full rounded-full bg-surface-elevated overflow-hidden"
          role="progressbar"
          aria-valuenow={stats.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Assessment completion: ${stats.answered} of ${stats.total} questions answered`}
        >
          <div
            className="h-full w-full origin-left rounded-full bg-primary transition-transform duration-300"
            style={{ transform: `scaleX(${Math.max(0, Math.min(1, stats.percent / 100))})` }}
          />
        </div>

        {session.attempt?.poolNotice && (
          <div
            role="status"
            className="rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-foreground flex items-start gap-2"
          >
            <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <span>{session.attempt.poolNotice}</span>
          </div>
        )}
      </div>

      {/* Main Split Workspace: Question Area + Desktop Navigator */}
      <div className="grid lg:grid-cols-[1fr_290px] gap-6 items-start">
        {/* Question Card */}
        <Card className="min-w-0">
          <CardContent className="p-4 sm:p-6 space-y-6">
            <QuestionRenderer
              question={currentQuestion}
              answerPayload={currentAnswer.answerPayload}
              onChangeAnswer={updateCurrentAnswer}
            />

            {/* Footer Navigation Controls */}
            <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentIndex === 0}
                  onClick={() => goToQuestion(currentIndex - 1)}
                >
                  <ChevronLeft className="mr-1 h-4 w-4" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant={currentAnswer.isFlagged ? 'default' : 'outline'}
                  size="sm"
                  onClick={toggleFlagCurrent}
                  aria-pressed={Boolean(currentAnswer.isFlagged)}
                >
                  <Flag className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  {currentAnswer.isFlagged ? 'Flagged' : 'Flag'}
                </Button>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => flushDirtyAnswers(currentIndex)}
                >
                  <Save className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Save
                </Button>
                {currentIndex < questions.length - 1 ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => goToQuestion(currentIndex + 1)}
                  >
                    Next Question
                    <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setConfirmSubmitOpen(true)}
                  >
                    Review &amp; Submit
                    <Send className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Desktop Question Navigator */}
        <aside className="hidden lg:block sticky top-24">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Question Navigator</CardTitle>
              <CardDescription className="text-xs">
                Jump to any question or review flagged items.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-4 gap-2" role="navigation" aria-label="Question navigator">
                {questions.map((q, idx) => {
                  const entry = answersMap[q.questionId];
                  const answered = isQuestionAnswered(q, entry);
                  const flagged = Boolean(entry?.isFlagged);
                  const isCurrent = idx === currentIndex;
                  return (
                    <button
                      key={q.questionId}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      aria-current={isCurrent ? 'step' : undefined}
                      aria-label={`Question ${idx + 1}${answered ? ', answered' : ', unanswered'}${flagged ? ', flagged' : ''}`}
                      className={`relative h-10 rounded-xl border text-xs font-extrabold transition ${
                        isCurrent
                          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                          : answered
                            ? 'border-success/40 bg-success/15 text-success'
                            : 'border-border bg-surface text-muted hover:text-foreground hover:bg-surface-hover'
                      }`}
                    >
                      {idx + 1}
                      {flagged && (
                        <span
                          className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-warning ring-2 ring-card"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] text-muted pt-2 border-t border-border">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-success/70" /> Answered ({stats.answered})
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-warning" /> Flagged ({stats.flagged})
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border border-border bg-surface" /> Remaining ({stats.unanswered})
                </div>
              </div>

              <Button
                type="button"
                className="w-full"
                onClick={() => setConfirmSubmitOpen(true)}
                isLoading={submitting}
              >
                Finish &amp; Submit
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Mobile Question Navigator Modal */}
      <Modal
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        title="Jump to Question"
        description={`${stats.answered} of ${stats.total} answered · ${stats.flagged} flagged`}
        size="sm"
      >
        <div className="grid grid-cols-4 gap-2.5">
          {questions.map((q, idx) => {
            const entry = answersMap[q.questionId];
            const answered = isQuestionAnswered(q, entry);
            const flagged = Boolean(entry?.isFlagged);
            const isCurrent = idx === currentIndex;
            return (
              <button
                key={q.questionId}
                type="button"
                onClick={() => goToQuestion(idx)}
                className={`relative h-12 rounded-xl border text-sm font-extrabold transition ${
                  isCurrent
                    ? 'border-primary bg-primary text-primary-foreground'
                    : answered
                      ? 'border-success/40 bg-success/15 text-success'
                      : 'border-border bg-surface text-foreground'
                }`}
              >
                {idx + 1}
                {flagged && (
                  <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-warning ring-2 ring-card" />
                )}
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Submission Confirmation Modal */}
      <Modal
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        title="Submit Skill Assessment?"
        description="Once submitted, your answers will be scored on the server and recorded in your assessment history."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmSubmitOpen(false)}
            >
              Continue Reviewing
            </Button>
            <Button
              type="button"
              size="sm"
              isLoading={submitting}
              onClick={() => executeSubmit(false)}
            >
              Confirm &amp; Submit
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <div className="rounded-xl border border-border bg-surface-elevated p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted">Answered Questions</span>
              <span className="font-bold text-foreground">{stats.answered} / {stats.total}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Unanswered Questions</span>
              <span className="font-bold text-foreground">{stats.unanswered}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Flagged for Review</span>
              <span className="font-bold text-foreground">{stats.flagged}</span>
            </div>
          </div>

          {stats.unanswered > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-foreground">
              <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                You still have <strong>{stats.unanswered}</strong> unanswered question{stats.unanswered === 1 ? '' : 's'}. Unanswered items receive 0 points.
              </span>
            </div>
          )}
        </div>
      </Modal>
    </PageShell>
  );
}
