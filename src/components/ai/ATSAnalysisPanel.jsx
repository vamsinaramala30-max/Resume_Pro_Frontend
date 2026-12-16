import { useState } from 'react';
import {
  Sparkles,
  Loader2,
  Check,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  SearchCheck,
} from 'lucide-react';
import { getScoreColor } from '../../lib/atsScore.js';
import { apiAIATS, apiAIDiagnostic } from '../../lib/api.js';
import AIQuotaBadge from './AIQuotaBadge.jsx';

export default function ATSAnalysisPanel({
  data,
  ats,
  user,
  token,
  aiQuota,
  onUpdateTargetMeta,
  onQuotaUpdate,
  onRequireAuth,
}) {
  const [busyMode, setBusyMode] = useState(''); // '' | 'diagnostic' | 'ai'
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);
  const [reportSource, setReportSource] = useState(''); // 'deterministic' | 'ai'

  const runDiagnostic = async () => {
    if (!token) {
      onRequireAuth?.();
      return;
    }
    setBusyMode('diagnostic');
    setError('');
    try {
      const res = await apiAIDiagnostic(data, data.meta?.targetJobDescription || '');
      if (res?.diagnostic) {
        setReport(res.diagnostic);
        setReportSource('deterministic');
      }
    } catch (err) {
      setError(err?.message || 'Unable to run structural diagnostic.');
    } finally {
      setBusyMode('');
    }
  };

  const runAiAnalysis = async () => {
    if (!token) {
      onRequireAuth?.();
      return;
    }
    setBusyMode('ai');
    setError('');
    try {
      const res = await apiAIATS(data, data.meta?.targetJobDescription || '');
      setReport(res);
      setReportSource('ai');
      if (res?.aiUsage) onQuotaUpdate?.(res.aiUsage);
    } catch (err) {
      setError(err?.message || 'AI ATS analysis failed. No AI quota was deducted.');
    } finally {
      setBusyMode('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-foreground">ATS Readiness &amp; Compatibility</h3>
          <p className="text-xs text-muted">
            Instant structural score plus transparent keyword, readability, and formatting diagnostics.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="text-base font-mono font-medium tabular-nums px-3 py-1 rounded-lg border border-border"
            style={{ color: getScoreColor(ats.total), backgroundColor: `${getScoreColor(ats.total)}12` }}
          >
            {ats.total}% ({ats.grade})
          </span>
        </div>
      </div>

      {user && (
        <AIQuotaBadge
          usage={aiQuota?.usage}
          available={aiQuota?.available}
          loading={aiQuota?.loading}
          error={aiQuota?.error}
          onRefresh={aiQuota?.refresh}
          compact
        />
      )}

      {/* Breakdown Bars */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {Object.entries(ats.breakdown || {}).map(([key, item]) => (
          <div key={key} className="rounded-xl border border-border bg-surface p-2.5 text-xs">
            <div className="font-medium text-muted capitalize">{key}</div>
            <div className="font-mono font-medium tabular-nums text-foreground mt-0.5">
              {item.score}/{item.max}
            </div>
          </div>
        ))}
      </div>

      {ats.tips?.length > 0 && (
        <div className="rounded-xl border border-border bg-surface-elevated p-4 space-y-2">
          <div className="text-xs font-bold text-foreground uppercase tracking-wider">Quick Structural Tips</div>
          <ul className="space-y-1 text-xs text-muted">
            {ats.tips.map((tip, i) => (
              <li key={i} className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-3">
        <div>
          <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-1">
            Target Role (Optional)
          </label>
          <input
            type="text"
            value={data.meta?.targetRole || ''}
            onChange={(e) => onUpdateTargetMeta?.({ targetRole: e.target.value })}
            placeholder="e.g. Senior Backend Engineer"
            className="w-full rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-1">
            Target Job Description (Optional)
          </label>
          <textarea
            rows={5}
            value={data.meta?.targetJobDescription || ''}
            onChange={(e) => onUpdateTargetMeta?.({ targetJobDescription: e.target.value })}
            placeholder="Paste the job description to identify missing keywords, formatting issues, and ATS match gaps..."
            className="w-full rounded-xl bg-background border border-border p-3 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={runAiAnalysis}
            disabled={Boolean(busyMode)}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 transition disabled:opacity-50"
          >
            {busyMode === 'ai' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {user ? 'Run AI ATS Analysis' : 'Sign In for AI Analysis'}
          </button>

          <button
            type="button"
            onClick={runDiagnostic}
            disabled={Boolean(busyMode)}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs font-bold text-foreground hover:bg-surface-hover transition disabled:opacity-50"
          >
            {busyMode === 'diagnostic' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <SearchCheck className="h-4 w-4 text-primary" />
            )}
            Free Format &amp; Keyword Check
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={runAiAnalysis}
            disabled={Boolean(busyMode)}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-bold hover:bg-rose-500/30 shrink-0"
          >
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      )}

      {report && (
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm">
              <ShieldCheck className="w-4 h-4 text-primary" />
              {reportSource === 'ai' ? 'AI ATS Compatibility Report' : 'Deterministic ATS Diagnostic'}
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-lg bg-card border border-border px-2.5 py-1 font-bold text-foreground">
                Estimated ATS: {report.atsScore}%
              </span>
              {report.structureScore !== undefined && (
                <span className="rounded-lg bg-card border border-border px-2.5 py-1 font-semibold text-muted">
                  Structure: {report.structureScore}%
                </span>
              )}
              {report.sectionCompletenessScore !== undefined && (
                <span className="rounded-lg bg-card border border-border px-2.5 py-1 font-semibold text-muted">
                  Completeness: {report.sectionCompletenessScore}%
                </span>
              )}
              {report.formattingScore !== undefined && (
                <span className="rounded-lg bg-card border border-border px-2.5 py-1 font-semibold text-muted">
                  Formatting: {report.formattingScore}%
                </span>
              )}
              {report.readabilityScore !== undefined && (
                <span className="rounded-lg bg-card border border-border px-2.5 py-1 font-semibold text-muted">
                  Readability: {report.readabilityScore}%
                </span>
              )}
              {report.keywordMatchScore !== null && report.keywordMatchScore !== undefined && (
                <span className="rounded-lg bg-card border border-border px-2.5 py-1 font-semibold text-primary">
                  JD Match: {report.keywordMatchScore}%
                  {report.keywordCoverage?.totalCount > 0
                    ? ` (${report.keywordCoverage.matchedCount}/${report.keywordCoverage.totalCount})`
                    : ''}
                </span>
              )}
            </div>
          </div>

          {report.scoreExplanation && (
            <p className="text-muted leading-relaxed bg-card/80 border border-border rounded-xl p-3">
              {report.scoreExplanation}
            </p>
          )}

          {Array.isArray(report.criteriaBreakdown) && report.criteriaBreakdown.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-3 space-y-2">
              <div className="font-bold text-foreground uppercase tracking-wider text-[11px]">
                Transparent Scoring Criteria
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {report.criteriaBreakdown.map((item) => (
                  <div key={item.id} className="rounded-lg border border-border bg-surface p-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-foreground">{item.label}</span>
                      <span className="font-mono font-medium text-primary-text tabular-nums">{item.score}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-background overflow-hidden">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, item.score)}%` }} />
                    </div>
                    <p className="text-[11px] text-muted">{item.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-card p-3 space-y-1.5">
              <div className="font-bold text-emerald-500">
                Matched Keywords ({report.matchedKeywords?.length || 0})
              </div>
              {report.matchedKeywords?.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {report.matchedKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-500 font-medium"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-muted">Paste a job description to see matched keywords.</p>
              )}
            </div>

            <div className="rounded-xl border border-border bg-card p-3 space-y-1.5">
              <div className="font-bold text-amber-500">
                Missing Keywords ({report.missingKeywords?.length || 0})
              </div>
              {report.missingKeywords?.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {report.missingKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[11px] text-amber-500 font-medium"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-muted">No obvious missing keywords detected.</p>
              )}
            </div>
          </div>

          {report.assessedNotOnResumeMatches?.length > 0 && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-1.5">
              <div className="font-bold text-emerald-400">
                Assessed Skills Matching JD (Not Listed on This Resume Yet)
              </div>
              <p className="text-[11px] text-muted">
                You already passed Skill Assessments for these job keywords — add them under Skills if relevant (assessment passes do not count as work experience):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {report.assessedNotOnResumeMatches.map((m) => (
                  <span
                    key={m.keyword}
                    className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-semibold text-emerald-300"
                  >
                    {m.skillName} ({m.scorePercent ?? 'passed'}%)
                  </span>
                ))}
              </div>
            </div>
          )}

          {(report.relevantExperience?.length > 0 || report.relevantProjects?.length > 0) && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-card p-3 space-y-1.5">
                <div className="font-bold text-foreground">
                  Relevant Experience ({report.relevantExperience?.length || 0})
                </div>
                {report.relevantExperience?.length > 0 ? (
                  <div className="space-y-1">
                    {report.relevantExperience.map((exp, i) => (
                      <div key={exp.id || i} className="text-[11px] text-muted">
                        <span className="font-semibold text-foreground">
                          {exp.role}{exp.company ? ` @ ${exp.company}` : ''}
                        </span>
                        {exp.reason ? ` — ${exp.reason}` : ''}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted">No direct JD keyword overlap in experience entries.</p>
                )}
              </div>
              <div className="rounded-xl border border-border bg-card p-3 space-y-1.5">
                <div className="font-bold text-foreground">
                  Relevant Projects ({report.relevantProjects?.length || 0})
                </div>
                {report.relevantProjects?.length > 0 ? (
                  <div className="space-y-1">
                    {report.relevantProjects.map((proj, i) => (
                      <div key={proj.id || i} className="text-[11px] text-muted">
                        <span className="font-semibold text-foreground">{proj.name}</span>
                        {proj.reason ? ` — ${proj.reason}` : ''}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted">No direct JD keyword overlap in projects.</p>
                )}
              </div>
            </div>
          )}

          {report.missingInformation?.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-3 space-y-1.5">
              <div className="font-bold text-foreground uppercase tracking-wider text-[11px]">
                Missing Information ({report.missingInformation.length})
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-muted">
                {report.missingInformation.map((item, idx) => (
                  <li key={`${item.section}-${item.field}-${idx}`}>
                    <span className="font-semibold text-foreground capitalize">{item.section}:</span> {item.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(report.formattingIssues?.length > 0 || report.sectionIssues?.length > 0) && (
            <div className="space-y-2">
              <div className="font-bold text-foreground uppercase tracking-wider text-[11px]">
                Formatting &amp; Section Diagnostics
              </div>
              <div className="space-y-1.5">
                {(report.formattingIssues || []).map((item, idx) => (
                  <div key={`fmt-${idx}`} className="rounded-xl border border-border bg-card p-2.5 flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-foreground">{item.issue}</span>
                      {item.fix && <span className="text-muted"> — {item.fix}</span>}
                    </div>
                  </div>
                ))}
                {(report.sectionIssues || []).map((item, idx) => (
                  <div key={`sec-${idx}`} className="rounded-xl border border-border bg-card p-2.5 flex items-start gap-2">
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                        item.status === 'missing' ? 'text-rose-500' : 'text-amber-500'
                      }`}
                    />
                    <div>
                      <span className="font-semibold text-foreground">{item.message}</span>
                      {item.fix && <span className="text-muted"> — {item.fix}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.suggestions?.length > 0 && (
            <div className="space-y-2">
              <div className="font-bold text-foreground uppercase tracking-wider text-[11px]">
                How to Improve This Score
              </div>
              <div className="space-y-2">
                {report.suggestions.map((s, idx) => {
                  const isObj = s && typeof s === 'object';
                  return (
                    <div key={idx} className="rounded-xl border border-border bg-card p-3 space-y-1">
                      <div className="font-bold text-foreground">
                        {isObj ? s.title : s}
                      </div>
                      {isObj && s.reason && <div className="text-muted">Why: {s.reason}</div>}
                      {isObj && s.action && <div className="text-primary font-medium">Action: {s.action}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {report.disclaimer && (
            <p className="text-[11px] text-muted italic border-t border-border pt-2.5">
              {report.disclaimer}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
