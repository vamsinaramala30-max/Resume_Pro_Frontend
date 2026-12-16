import { PROFICIENCY_META } from '../../lib/apiAssessment.js';
import { Badge } from '../ui/index.jsx';

function barToneClass(score) {
  const n = Number(score) || 0;
  if (n >= 85) return 'bg-emerald-500';
  if (n >= 65) return 'bg-sky-500';
  if (n >= 40) return 'bg-amber-500';
  return 'bg-rose-500';
}

export function SkillScoresChart({ items = [] }) {
  if (!items.length) {
    return (
      <p className="text-xs text-muted py-4 text-center">
        Complete at least one skill assessment to view real skill performance bars.
      </p>
    );
  }

  return (
    <div className="space-y-3.5" role="list" aria-label="Skill assessment scores chart">
      {items.map((item) => {
        const score = Math.min(100, Math.max(0, Number(item.bestScorePercent) || 0));
        const meta = PROFICIENCY_META[item.proficiencyLevel] || PROFICIENCY_META.Foundation;
        return (
          <div key={item.skillId} role="listitem" className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-foreground truncate">{item.skillName}</span>
                <Badge variant={meta.badgeVariant} size="sm">
                  {item.proficiencyLevel}
                </Badge>
              </div>
              <span className="font-extrabold text-foreground tabular-nums shrink-0">
                {score}%
              </span>
            </div>
            <div
              className="h-2.5 w-full rounded-full bg-surface-elevated overflow-hidden"
              role="progressbar"
              aria-valuenow={Math.round(score)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${item.skillName}: ${score}% (${item.proficiencyLevel})`}
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${meta.barClass}`}
                style={{ width: `${score}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DifficultyPerformanceChart({ items = [] }) {
  if (!items.length) {
    return (
      <p className="text-xs text-muted py-4 text-center">
        Difficulty breakdown will appear after your first submitted assessment.
      </p>
    );
  }

  const labelMap = {
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
  };

  return (
    <div className="space-y-3.5" role="list" aria-label="Performance by difficulty">
      {items.map((row) => {
        const pct = Math.min(100, Math.max(0, Number(row.scorePercent) || 0));
        return (
          <div key={row.difficulty} role="listitem" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                {labelMap[row.difficulty] || row.difficulty}
                <span className="ml-1.5 text-muted font-normal">
                  ({row.correctCount}/{row.totalQuestions})
                </span>
              </span>
              <span className="font-bold text-foreground tabular-nums">{pct}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-surface-elevated overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${barToneClass(pct)}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TopicMasteryChart({ items = [] }) {
  if (!items.length) {
    return (
      <p className="text-xs text-muted py-4 text-center">
        Topic-level analytics appear after submitting an assessment.
      </p>
    );
  }

  return (
    <div className="space-y-3" role="list" aria-label="Topic performance breakdown">
      {items.map((topic) => {
        const pct = Math.min(100, Math.max(0, Number(topic.scorePercent) || 0));
        return (
          <div key={`${topic.skillId || ''}-${topic.topicSlug}`} role="listitem" className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0 truncate">
                <span className="font-semibold text-foreground">{topic.topicName}</span>
                {topic.skillName && (
                  <span className="ml-1.5 text-[11px] text-muted">· {topic.skillName}</span>
                )}
              </div>
              <span className="font-bold text-foreground tabular-nums shrink-0">{pct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-surface-elevated overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${barToneClass(pct)}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ScoreHistoryTrendChart({ items = [] }) {
  if (!items.length) {
    return (
      <p className="text-xs text-muted py-4 text-center">
        Attempt history trend appears once you complete assessments.
      </p>
    );
  }

  if (items.length === 1) {
    const only = items[0];
    return (
      <div className="rounded-xl border border-border bg-surface/60 p-4 flex items-center justify-between text-xs">
        <div>
          <p className="font-bold text-foreground">{only.skillName}</p>
          <p className="text-muted">
            {new Date(only.createdAt).toLocaleDateString()} · {only.proficiencyLevel}
          </p>
        </div>
        <span className="text-lg font-mono font-medium text-primary-text tabular-nums">{only.scorePercent}%</span>
      </div>
    );
  }

  const width = 520;
  const height = 160;
  const padX = 24;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const points = items.map((pt, idx) => {
    const x = padX + (idx / Math.max(1, items.length - 1)) * plotW;
    const y = padY + (1 - Math.min(100, Math.max(0, Number(pt.scorePercent) || 0)) / 100) * plotH;
    return { ...pt, x, y };
  });

  const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="space-y-2">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-40 min-w-[240px]"
          role="img"
          aria-label={`Score trend across ${items.length} assessment attempts`}
        >
          {[0, 50, 100].map((tick) => {
            const y = padY + (1 - tick / 100) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity="0.12"
                  strokeDasharray="4 4"
                />
                <text
                  x={4}
                  y={y + 3}
                  fontSize="10"
                  fill="currentColor"
                  opacity="0.55"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          <polyline
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />

          {points.map((pt) => (
            <g key={pt.attemptId}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="4.5"
                fill={pt.passed ? 'var(--success)' : 'var(--error)'}
                stroke="var(--card)"
                strokeWidth="2"
              >
                <title>{`${pt.skillName}: ${pt.scorePercent}% (${pt.proficiencyLevel})`}</title>
              </circle>
            </g>
          ))}
        </svg>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span>Oldest ({items[0].skillName}: {items[0].scorePercent}%)</span>
        <span>Latest ({items[items.length - 1].skillName}: {items[items.length - 1].scorePercent}%)</span>
      </div>
    </div>
  );
}
