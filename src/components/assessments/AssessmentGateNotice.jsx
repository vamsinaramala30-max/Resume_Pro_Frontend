import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import { Button, Badge } from '../ui/index.jsx';

/**
 * Displays optional, non-blocking Career Intelligence guidance while keeping Resume Builder
 * immediately accessible at all times.
 */
export default function AssessmentGateNotice({
  gate,
  onDismiss,
  showPendingWhenUnlocked = false,
}) {
  const needsOptionalDiscovery = Boolean(
    gate && !gate.onboardingCompleted && !gate.onboardingSkipped
  );
  const hasPendingAfterUnlock = Boolean(
    gate?.unlocked &&
      showPendingWhenUnlocked &&
      ((gate?.pendingSkills?.length || 0) > 0 ||
        (gate?.failedSkills?.length || 0) > 0 ||
        needsOptionalDiscovery)
  );
  if (!gate || !hasPendingAfterUnlock) return null;

  const needsOnboarding = needsOptionalDiscovery || !gate.onboardingCompleted || gate.requiredTotal === 0;
  const nextPending = gate.pendingSkills?.[0] || null;
  const nextFailed = gate.failedSkills?.[0] || null;
  const nextTargetSkill = nextPending || nextFailed;

  return (
    <div
      role="status"
      className="rounded-2xl border border-primary/30 bg-primary/10 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary-text">
          {gate.requiredCompleted > 0 && gate.requiredPending === 0 && gate.requiredFailed === 0 ? (
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Compass className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-foreground">
              {needsOnboarding
                ? 'Optional Career Discovery Available'
                : 'Optional Skill Verification & Learning Progress'}
            </span>
            {gate.requiredTotal > 0 && (
              <Badge variant="gold" size="sm">
                {gate.requiredCompleted}/{gate.requiredTotal} verified
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {gate.pendingSkills?.length || gate.failedSkills?.length
              ? `You can continue building resumes freely. Complete pending assessments (${[
                  ...(gate.pendingSkills || []),
                  ...(gate.failedSkills || []),
                ]
                  .slice(0, 4)
                  .map((s) => s.skillName)
                  .join(', ')}) anytime to earn verified evidence and tailored feedback.`
              : gate.message ||
                'Resume Builder is ready. Optionally set career goals and run verified skill checks whenever helpful.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {needsOnboarding ? (
          <Button asChild size="sm">
            <Link to="/skills/onboarding">
              Explore Career Discovery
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
          <Link to="/skills">Career Intelligence Hub</Link>
        </Button>
        {onDismiss ? (
          <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
            Dismiss
          </Button>
        ) : null}
      </div>
    </div>
  );
}
