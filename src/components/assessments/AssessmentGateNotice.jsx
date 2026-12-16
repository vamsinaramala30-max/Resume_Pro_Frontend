import { Link } from 'react-router-dom';
import {
  ShieldAlert,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Clock,
  RotateCcw,
  Compass,
} from 'lucide-react';
import { Button, Badge, Card, CardContent } from '../ui/index.jsx';

/**
 * Displays clear, actionable guidance when a new user has not yet completed
 * Career Onboarding & their required Skill Assessment before creating their first resume.
 */
export default function AssessmentGateNotice({
  gate,
  variant = 'banner', // 'banner' | 'blocking'
  onBack,
  showPendingWhenUnlocked = false,
}) {
  const hasPendingAfterUnlock = Boolean(
    gate?.unlocked &&
      showPendingWhenUnlocked &&
      ((gate?.pendingSkills?.length || 0) > 0 || (gate?.failedSkills?.length || 0) > 0)
  );
  if (!gate || (gate.unlocked && !hasPendingAfterUnlock)) return null;

  const needsOnboarding = !gate.unlocked && (!gate.onboardingCompleted || gate.requiredTotal === 0);
  const nextPending = gate.pendingSkills?.[0] || null;
  const nextFailed = gate.failedSkills?.[0] || null;
  const nextTargetSkill = nextPending || nextFailed;

  const progressPercent =
    gate.requiredTotal > 0
      ? Math.round((gate.requiredCompleted / gate.requiredTotal) * 100)
      : 0;

  if (variant === 'blocking') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-8">
        <Card className="max-w-2xl w-full border-primary/30 shadow-card-hover">
          <CardContent className="p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-primary/15 text-primary-text">
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <Badge variant="gold" size="sm">
                  First-Resume Requirement
                </Badge>
                <h1 className="text-xl sm:text-2xl font-extrabold text-foreground">
                  {needsOnboarding
                    ? 'Complete Career Onboarding & Skill Assessment'
                    : 'Complete Your Required Skill Assessment'}
                </h1>
                <p className="text-sm text-muted leading-relaxed">
                  {gate.message ||
                    'Every new member completes a verified baseline skill assessment before creating their first resume so your career profile and resume start grounded in real skill signals.'}
                </p>
              </div>
            </div>

            {gate.requiredTotal > 0 && (
              <div className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted">Required Assessment Progress</span>
                  <span className="text-primary-text">
                    {gate.requiredCompleted} / {gate.requiredTotal} completed ({progressPercent}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-background overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-2 pt-1">
                  {[...(gate.pendingSkills || []), ...(gate.failedSkills || [])].map((s) => (
                    <Link
                      key={s.skillId}
                      to={`/skills/assess/${s.skillId}`}
                      className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2.5 text-xs font-semibold text-foreground hover:border-primary/40 transition min-h-[42px]"
                    >
                      <span className="flex items-center gap-2 truncate">
                        {s.status === 'failed' ? (
                          <RotateCcw className="h-3.5 w-3.5 text-error shrink-0" aria-hidden="true" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-warning shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{s.skillName}</span>
                      </span>
                      <span className="text-primary-text font-bold shrink-0 ml-2">
                        {s.status === 'failed' ? 'Retake →' : 'Assess →'}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {needsOnboarding ? (
                <Button asChild size="default" className="w-full sm:w-auto">
                  <Link to="/skills/onboarding">
                    <Compass className="mr-2 h-4 w-4" aria-hidden="true" />
                    Start Career Onboarding
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              ) : nextTargetSkill ? (
                <Button asChild size="default" className="w-full sm:w-auto">
                  <Link to={`/skills/assess/${nextTargetSkill.skillId}`}>
                    <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
                    {nextTargetSkill.status === 'failed'
                      ? `Retake ${nextTargetSkill.skillName}`
                      : `Take ${nextTargetSkill.skillName} Assessment`}
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              ) : null}

              <Button asChild variant="outline" size="default" className="w-full sm:w-auto">
                <Link to="/skills">Go to Skill Assessments</Link>
              </Button>

              {onBack && (
                <Button type="button" variant="ghost" size="default" onClick={onBack}>
                  Back
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="rounded-2xl border border-primary/35 bg-primary/10 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary-text">
          {gate.requiredCompleted > 0 && gate.requiredPending === 0 && gate.requiredFailed === 0 ? (
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-foreground">
              {hasPendingAfterUnlock
                ? 'Pending Skill Assessment Requirements'
                : needsOnboarding
                  ? 'Step 1: Complete Career Onboarding & Skill Assessment'
                  : 'Complete Required Skill Assessment to Unlock First Resume'}
            </span>
            {gate.requiredTotal > 0 && (
              <Badge variant="gold" size="sm">
                {gate.requiredCompleted}/{gate.requiredTotal} passed
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {hasPendingAfterUnlock
              ? `Newly added or incomplete skill(s) (${[...(gate.pendingSkills || []), ...(gate.failedSkills || [])]
                  .slice(0, 4)
                  .map((s) => s.skillName)
                  .join(', ')}) remain marked pending until you pass their assessments. Existing resumes stay unlocked.`
              : gate.message}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {needsOnboarding ? (
          <Button asChild size="sm">
            <Link to="/skills/onboarding">
              Complete Onboarding
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        ) : nextTargetSkill ? (
          <Button asChild size="sm">
            <Link to={`/skills/assess/${nextTargetSkill.skillId}`}>
              {nextTargetSkill.status === 'failed'
                ? `Retake ${nextTargetSkill.skillName}`
                : `Assess ${nextTargetSkill.skillName}`}
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        ) : null}
        <Button asChild variant="outline" size="sm">
          <Link to="/skills">Assessment Hub</Link>
        </Button>
      </div>
    </div>
  );
}
