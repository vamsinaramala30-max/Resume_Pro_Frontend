import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  Clock,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  FileText,
  Info,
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
  Select,
  PageSkeleton,
  ErrorState,
  SuccessBanner,
} from '../../components/ui/index.jsx';
import {
  DifficultyPerformanceChart,
  TopicMasteryChart,
} from '../../components/assessments/AssessmentCharts.jsx';
import {
  apiGetAssessmentResult,
  apiRetakeSkillAssessment,
  DIFFICULTY_OPTIONS,
  PROFICIENCY_META,
  QUESTION_TYPE_LABELS,
  formatDurationSeconds,
} from '../../lib/apiAssessment.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';
import { useSeo } from '../../lib/seo.js';

function formatUserAnswerDisplay(item) {
  const ans = item.userAnswer || {};
  if (item.questionType === 'multi_select') {
    const picked = Array.isArray(ans.selectedOptionIds) ? ans.selectedOptionIds : [];
    if (!picked.length) return 'No option selected';
    const optMap = new Map((item.options || []).map((o) => [o.id, o.text]));
    return picked.map((id) => `${id.toUpperCase()}: ${optMap.get(id) || id}`).join(' | ');
  }
  if (item.questionType === 'coding' || (item.questionType === 'debugging' && ans.code !== undefined)) {
    return ans.code || 'No code submitted';
  }
  if (item.questionType === 'conceptual' && ans.text !== undefined) {
    return ans.text || 'No explanation submitted';
  }
  if (ans.selectedOptionId) {
    const opt = (item.options || []).find((o) => o.id === ans.selectedOptionId);
    return opt ? `${opt.id.toUpperCase()}: ${opt.text}` : ans.selectedOptionId;
  }
  return 'Unanswered';
}

function formatExpectedAnswerDisplay(item) {
  const key = item.answerKey || {};
  const optMap = new Map((item.options || []).map((o) => [o.id, o.text]));
  if (key.correctOptionId) {
    return `${String(key.correctOptionId).toUpperCase()}: ${optMap.get(key.correctOptionId) || key.correctOptionId}`;
  }
  if (Array.isArray(key.correctOptionIds)) {
    return key.correctOptionIds.map((id) => `${String(id).toUpperCase()}: ${optMap.get(id) || id}`).join(' | ');
  }
  if (key.referenceSolution) return key.referenceSolution;
  if (key.referenceAnswer) return key.referenceAnswer;
  return 'Evaluated by rubric';
}

export default function AssessmentReport() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();
  const { addToast } = useToasts();

  useSeo({
    title: 'Assessment Report | Resume PRO',
    description: 'Detailed skill proficiency report, topic breakdown, strengths, and question-by-question review.',
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [reviewFilter, setReviewFilter] = useState('all'); // 'all' | 'incorrect' | 'correct'
  const [retakeDifficulty, setRetakeDifficulty] = useState('comprehensive');
  const [retaking, setRetaking] = useState(false);

  const loadReport = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiGetAssessmentResult(attemptId);
      setData(res);
      if (res?.attempt?.difficultyMode) {
        setRetakeDifficulty(res.attempt.difficultyMode);
      }
    } catch (err) {
      if (err?.status === 401) navigate('/auth');
      else setError(err?.message || 'Unable to load assessment report.');
    } finally {
      setLoading(false);
    }
  }, [attemptId, token, navigate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleRetake = async () => {
    if (!data?.skill?.id) return;
    setRetaking(true);
    try {
      const res = await apiRetakeSkillAssessment(data.skill.id, { difficultyMode: retakeDifficulty });
      if (res?.attempt?.id) {
        navigate(`/skills/attempt/${res.attempt.id}`);
      }
    } catch (err) {
      addToast('error', 'Retake Unavailable', err?.message || 'Unable to start retake right now.');
    } finally {
      setRetaking(false);
    }
  };

  const filteredReview = useMemo(() => {
    const items = data?.detailedReview || [];
    if (reviewFilter === 'correct') return items.filter((i) => i.isCorrect);
    if (reviewFilter === 'incorrect') return items.filter((i) => !i.isCorrect);
    return items;
  }, [data?.detailedReview, reviewFilter]);

  if (loading) {
    return (
      <PageShell>
        <PageSkeleton cards={4} rows={2} />
      </PageShell>
    );
  }

  if (error || !data) {
    return (
      <PageShell>
        <ErrorState title="Report Unavailable" message={error || 'Assessment report not found.'} onRetry={loadReport} />
      </PageShell>
    );
  }

  const { result, skill, attempt, retake, gate } = data;
  const profMeta = PROFICIENCY_META[result.proficiencyLevel] || PROFICIENCY_META.Foundation;

  return (
    <PageShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link to="/skills">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Back to Skill Assessments
          </Link>
        </Button>

        {gate?.unlocked && (
          <Button asChild size="sm">
            <Link to="/builder" state={{ fresh: true }}>
              <FileText className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Create Resume
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>

      {gate?.unlocked && gate?.existingResumesCount === 0 && (
        <SuccessBanner
          title="First Resume Unlocked!"
          message="You completed your required skill assessment. You can now build and save your first resume."
          action={
            <Button asChild size="sm">
              <Link to="/builder" state={{ fresh: true }}>
                Open Resume Builder
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          }
        />
      )}

      {/* Hero Result Card */}
      <Card className="border-primary/25 shadow-card-hover">
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={result.passed ? 'emerald' : 'red'} size="sm">
                  {result.passed ? 'Passed' : 'Below Passing Threshold'}
                </Badge>
                <Badge variant={profMeta.badgeVariant} size="sm">
                  {result.proficiencyLevel}
                </Badge>
                <Badge variant="outline" size="sm" className="capitalize">
                  {attempt.difficultyMode} · Attempt #{attempt.attemptNumber} · v{result.assessmentVersion}
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-foreground">
                {skill.name} Assessment Report
              </h1>
              <p className="text-sm text-muted max-w-2xl leading-relaxed">
                {profMeta.description}
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 shrink-0">
              <div className="rounded-2xl border border-border bg-surface-elevated px-6 py-4 text-center min-w-[140px]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Final Score
                </div>
                <div className="text-3xl sm:text-4xl font-black text-primary-text tabular-nums mt-0.5">
                  {result.scorePercent}%
                </div>
                <div className="text-[11px] text-muted mt-0.5">
                  Pass mark: {result.passingScorePercent}%
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-muted min-w-[160px]">
                <div className="flex items-center justify-between gap-4">
                  <span>Questions Correct:</span>
                  <strong className="text-foreground tabular-nums">
                    {result.correctQuestions} / {result.totalQuestions}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span>Weighted Points:</span>
                  <strong className="text-foreground tabular-nums">
                    {result.rawPoints} / {result.maxPoints}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden="true" /> Duration:
                  </span>
                  <strong className="text-foreground tabular-nums">
                    {formatDurationSeconds(result.durationSeconds)}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Topic & Difficulty Analytics */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary-text" aria-hidden="true" />
              Topic-Wise Performance
            </CardTitle>
            <CardDescription>
              Exact accuracy across each topic covered in {skill.name}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TopicMasteryChart items={result.topicBreakdown || []} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary-text" aria-hidden="true" />
              Difficulty-Wise Performance
            </CardTitle>
            <CardDescription>
              Breakdown across Beginner, Intermediate, and Advanced questions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <DifficultyPerformanceChart items={result.difficultyBreakdown || []} />
            {Array.isArray(result.questionTypeBreakdown) && result.questionTypeBreakdown.length > 0 && (
              <div className="pt-3 border-t border-border flex flex-wrap gap-2">
                {result.questionTypeBreakdown.map((qt) => (
                  <span
                    key={qt.questionType}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-foreground"
                  >
                    <span>{QUESTION_TYPE_LABELS[qt.questionType] || qt.questionType}:</span>
                    <strong className="text-primary-text tabular-nums">{qt.scorePercent}%</strong>
                  </span>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Strengths & Improvement Areas */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Award className="h-4 w-4 text-success" aria-hidden="true" />
              Strongest Assessed Areas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {result.strengths?.length > 0 ? (
              <ul className="space-y-2.5">
                {result.strengths.map((s) => (
                  <li
                    key={s.topicSlug}
                    className="rounded-xl border border-success/25 bg-success/10 p-3 text-xs leading-relaxed"
                  >
                    <div className="font-bold text-foreground">{s.topicName} ({s.scorePercent}%)</div>
                    <div className="text-muted mt-0.5">{s.summary}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">
                No topics reached the 70%+ mastery threshold in this attempt. Review the explanations below and retake to strengthen this baseline.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
              Improvement Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(result.recommendations || []).map((rec, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-border bg-surface-elevated p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground">{rec.title}</span>
                  <Badge
                    variant={rec.priority === 'high' ? 'red' : rec.priority === 'medium' ? 'amber' : 'default'}
                    size="sm"
                    className="capitalize"
                  >
                    {rec.priority}
                  </Badge>
                </div>
                <p className="text-muted leading-relaxed">{rec.description}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Retake Panel */}
      <Card>
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-foreground">Retake {skill.name} Assessment</h2>
            <p className="text-xs text-muted">
              {retake?.eligible
                ? 'Choose a difficulty level to start a fresh attempt. Completed passes remain preserved.'
                : `Cooldown active. Eligible again in ${formatDurationSeconds(retake?.cooldownRemainingSeconds || 0)}.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              value={retakeDifficulty}
              onChange={(e) => setRetakeDifficulty(e.target.value)}
              aria-label="Retake difficulty"
              className="w-full sm:w-52"
            >
              {DIFFICULTY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              onClick={handleRetake}
              disabled={!retake?.eligible}
              isLoading={retaking}
              className="w-full sm:w-auto"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Retake Assessment
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Question-by-Question Review */}
      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Question-by-Question Review</CardTitle>
            <CardDescription>
              Inspect your answers, evaluated rubric criteria, reference solutions, and explanations.
            </CardDescription>
          </div>
          <div className="inline-flex rounded-xl border border-border bg-surface p-1">
            {[
              { id: 'all', label: `All (${data.detailedReview?.length || 0})` },
              { id: 'incorrect', label: 'Needs Review' },
              { id: 'correct', label: 'Correct' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReviewFilter(f.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  reviewFilter === f.id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {filteredReview.map((item) => (
            <div
              key={item.questionId}
              className="rounded-2xl border border-border bg-surface/60 p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold text-muted">Q{item.order + 1}</span>
                  <Badge variant={item.isCorrect ? 'emerald' : 'red'} size="sm">
                    {item.isCorrect ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Correct
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3 w-3" aria-hidden="true" /> Needs Review
                      </>
                    )}
                  </Badge>
                  <Badge variant="outline" size="sm" className="capitalize">
                    {item.difficulty}
                  </Badge>
                  <Badge variant="default" size="sm">
                    {item.topicName}
                  </Badge>
                </div>
                <span className="text-xs font-bold text-foreground tabular-nums">
                  {item.pointsEarned} / {item.pointsPossible} pts
                </span>
              </div>

              <p className="text-sm font-bold text-foreground leading-relaxed whitespace-pre-wrap">
                {item.prompt}
              </p>

              <div className="grid md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-border bg-card p-3 space-y-1">
                  <div className="font-bold text-muted uppercase text-[10px]">Your Response</div>
                  <pre className="whitespace-pre-wrap break-words font-sans text-foreground">
                    {formatUserAnswerDisplay(item)}
                  </pre>
                </div>
                <div className="rounded-xl border border-success/30 bg-success/5 p-3 space-y-1">
                  <div className="font-bold text-success uppercase text-[10px]">Reference / Correct Answer</div>
                  <pre className="whitespace-pre-wrap break-words font-sans text-foreground">
                    {formatExpectedAnswerDisplay(item)}
                  </pre>
                </div>
              </div>

              {Array.isArray(item.evaluationDetails?.criteriaResults) &&
                item.evaluationDetails.criteriaResults.length > 0 && (
                  <div className="rounded-xl border border-border bg-card p-3 space-y-1.5 text-xs">
                    <div className="font-bold text-foreground">Rubric Evaluation</div>
                    <ul className="space-y-1">
                      {item.evaluationDetails.criteriaResults.map((crit) => (
                        <li key={crit.id} className="flex items-center gap-2">
                          {crit.passed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" aria-hidden="true" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-error shrink-0" aria-hidden="true" />
                          )}
                          <span className={crit.passed ? 'text-foreground' : 'text-muted'}>
                            {crit.label}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {item.explanation && (
                <div className="flex items-start gap-2 rounded-xl border border-border bg-surface-elevated p-3 text-xs text-muted leading-relaxed">
                  <Info className="h-4 w-4 text-primary-text shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item.explanation}</span>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </PageShell>
  );
}
