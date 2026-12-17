import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Loader2,
  Check,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  SearchCheck,
  Info,
} from 'lucide-react';
import { getScoreColor } from '../../lib/atsScore.js';
import {
  isResumeContentEmpty,
  normalizeLocalAtsScore,
  parseATSAnalysisResponse,
} from '../../lib/ai/atsContract.js';
import { formatAIErrorState } from '../../lib/ai/chatHelpers.js';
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
  const [analysisState, setAnalysisState] = useState('idle'); // 'idle' | 'loading' | 'success' | 'empty' | 'error'
  const [errorInfo, setErrorInfo] = useState(null);
  const [report, setReport] = useState(null);
  const [reportSource, setReportSource] = useState(''); // 'deterministic' | 'ai'
  const [retryUntil, setRetryUntil] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const inFlightRef = useRef(false);
  const abortControllerRef = useRef(null);
  const requestIdRef = useRef(0);
  const lastModeRef = useRef('ai');

  const safeData = data && typeof data === 'object' ? data : {};
  const safeMeta = safeData.meta && typeof safeData.meta === 'object' ? safeData.meta : {};
  const safeAts = useMemo(() => normalizeLocalAtsScore(ats, data), [ats, data]);
  const resumeEmpty = useMemo(() => isResumeContentEmpty(data), [data]);
  const breakdownEntries = useMemo(() => Object.entries(safeAts.breakdown || {}), [safeAts.breakdown]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!retryUntil || retryUntil <= Date.now()) {
      setCooldownSeconds(0);
      return undefined;
    }
    const update = () => {
      const remaining = Math.max(0, Math.ceil((retryUntil - Date.now()) / 1000));
      setCooldownSeconds(remaining);
      if (remaining <= 0) setRetryUntil(0);
    };
    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [retryUntil]);

  const executeAnalysis = async (mode) => {
    if (inFlightRef.current) return;
    if (!token) {
      onRequireAuth?.();
      return;
    }
    if (cooldownSeconds > 0) return;

    lastModeRef.current = mode;
    inFlightRef.current = true;
    const reqId = ++requestIdRef.current;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setBusyMode(mode);
    setAnalysisState('loading');
    setErrorInfo(null);

    const jobDescription = typeof safeMeta.targetJobDescription === 'string' ? safeMeta.targetJobDescription : '';

    try {
      const effectiveMode = mode === 'ai' && aiQuota?.available === false ? 'diagnostic' : mode;
      const rawRes =
        effectiveMode === 'diagnostic'
          ? await apiAIDiagnostic(safeData, jobDescription, { signal: controller.signal })
          : await apiAIATS(safeData, jobDescription, { signal: controller.signal });

      if (requestIdRef.current !== reqId) return;

      const parsed = parseATSAnalysisResponse(
        rawRes,
        effectiveMode === 'diagnostic' ? 'deterministic' : 'ai'
      );

      if (parsed.aiUsage) {
        onQuotaUpdate?.(parsed.aiUsage);
      }

      if (!parsed.ok || !parsed.report) {
        setReport(null);
        setReportSource('');
        setAnalysisState('empty');
        setErrorInfo({
          kind: 'empty',
          message: parsed.error || 'No usable ATS analysis data was returned.',
          retryable: true,
          retryAfterSeconds: 0,
        });
        return;
      }

      setReport(parsed.report);
      setReportSource(parsed.report.source);
      setAnalysisState('success');
      setErrorInfo(null);
    } catch (err) {
      if (err?.name === 'AbortError' || requestIdRef.current !== reqId) return;
      if (mode === 'ai' && err?.code === 'AI_UNAVAILABLE') {
        try {
          const fallbackRes = await apiAIDiagnostic(safeData, jobDescription, { signal: controller.signal });
          if (requestIdRef.current !== reqId) return;
          const parsedFallback = parseATSAnalysisResponse(fallbackRes, 'deterministic');
          if (parsedFallback.ok && parsedFallback.report) {
            setReport(parsedFallback.report);
            setReportSource('deterministic');
            setAnalysisState('success');
            setErrorInfo({
              kind: 'info',
              message: 'External LLM is not configured; displaying deterministic ATS diagnostics instead.',
              retryable: false,
              retryAfterSeconds: 0,
            });
            return;
          }
        } catch {
          // Fall through to standard error display
        }
      }
      const formatted = formatAIErrorState(
        err,
        mode === 'diagnostic'
          ? 'Unable to run structural diagnostic.'
          : 'AI ATS analysis failed. No AI quota was deducted.'
      );
      setAnalysisState('error');
      setErrorInfo(formatted);
      if (formatted.kind === 'rate_limit' && formatted.retryAfterSeconds > 0) {
        setRetryUntil(Date.now() + formatted.retryAfterSeconds * 1000);
      }
    } finally {
      if (requestIdRef.current === reqId) {
        inFlightRef.current = false;
        abortControllerRef.current = null;
        setBusyMode('');
      }
    }
  };

  const runDiagnostic = () => executeAnalysis('diagnostic');
  const runAiAnalysis = () => executeAnalysis('ai');
  const retryLastAnalysis = () => executeAnalysis(lastModeRef.current === 'diagnostic' ? 'diagnostic' : 'ai');

  const scoreBadgeColor = safeAts.hasScore ? getScoreColor(safeAts.total) : 'var(--muted)';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-foreground">ATS Readiness &amp; Compatibility</h3>
          <p className="text-xs text-muted">
            Instant structural score plus transparent keyword, readability, and formatting diagnostics.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span
            className="text-base font-mono font-medium tabular-nums px-3 py-1 rounded-lg border border-border"
            style={
              safeAts.hasScore
                ? { color: scoreBadgeColor, backgroundColor: `${scoreBadgeColor}12` }
                : undefined
            }
            aria-label={
              safeAts.hasScore
                ? `ATS readiness ${safeAts.total} percent, grade ${safeAts.grade}`
                : 'ATS readiness unavailable'
            }
          >
            {safeAts.hasScore ? `${safeAts.total}% (${safeAts.grade})` : 'Score unavailable'}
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
      {breakdownEntries.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {breakdownEntries.map(([key, item]) => (
            <div key={key} className="rounded-xl border border-border bg-surface p-2.5 text-xs">
              <div className="font-medium text-muted capitalize truncate">{key}</div>
              <div className="font-mono font-medium tabular-nums text-foreground mt-0.5">
                {item.score}/{item.max}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-surface/60 p-3 text-xs text-muted">
          Section score breakdown is not available for the current draft state.
        </div>
      )}

      {resumeEmpty && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
          <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Your resume draft is currently empty. Add contact details, summary, experience, or skills to generate a meaningful ATS score.
          </span>
        </div>
      )}

      {safeAts.tips.length > 0 && (
        <div className="rounded-xl border border-border bg-surface-elevated p-4 space-y-2">
          <div className="text-xs font-bold text-foreground uppercase tracking-wider">Quick Structural Tips</div>
          <ul className="space-y-1 text-xs text-muted">
            {safeAts.tips.map((tip, i) => (
              <li key={i} className="flex items-start gap-2">
                <Check className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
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
            value={safeMeta.targetRole || ''}
            onChange={(e) => onUpdateTargetMeta?.({ targetRole: e.target.value })}
            placeholder="e.g. Senior Backend Engineer"
            className="w-full rounded-xl bg-background border border-border px-3 py-2 text-base sm:text-sm text-foreground outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-1">
            Target Job Description (Optional)
          </label>
          <textarea
            rows={5}
            value={safeMeta.targetJobDescription || ''}
            onChange={(e) => onUpdateTargetMeta?.({ targetJobDescription: e.target.value })}
            placeholder="Paste the job description to identify missing keywords, formatting issues, and ATS match gaps..."
            className="w-full rounded-xl bg-background border border-border p-3 text-base sm:text-sm text-foreground outline-none focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={runDiagnostic}
            disabled={Boolean(busyMode) || cooldownSeconds > 0}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition disabled:opacity-50 ${
              aiQuota?.available === false
                ? 'bg-primary text-primary-foreground hover:brightness-110'
                : 'border border-border bg-surface-elevated text-foreground hover:bg-surface-hover'
            }`}
          >
            {busyMode === 'diagnostic' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <SearchCheck className="h-4 w-4" aria-hidden="true" />
            )}
            {busyMode === 'diagnostic' ? 'Checking Formatting & Keywords...' : 'Free Format & Keyword Check'}
          </button>

          {aiQuota?.available !== false && (
            <button
              type="button"
              onClick={runAiAnalysis}
              disabled={Boolean(busyMode) || cooldownSeconds > 0}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 transition disabled:opacity-50"
            >
              {busyMode === 'ai' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
              {busyMode === 'ai'
                ? 'Running AI ATS Analysis...'
                : user
                  ? 'Run AI ATS Analysis'
                  : 'Sign In for AI Analysis'}
            </button>
          )}
        </div>
      </div>

      {analysisState === 'loading' && (
        <div
          role="status"
          aria-busy="true"
          className="rounded-2xl border border-primary/25 bg-primary/5 p-4 flex items-center gap-3 text-xs text-foreground"
        >
          <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" aria-hidden="true" />
          <span>
            {busyMode === 'ai'
              ? 'Running AI ATS compatibility review against your resume and target job description...'
              : 'Running deterministic formatting, section health, and keyword coverage diagnostic...'}
          </span>
        </div>
      )}

      {errorInfo && (
        <div
          role={errorInfo.kind === 'info' ? 'status' : 'alert'}
          className={`rounded-xl border p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
            errorInfo.kind === 'info'
              ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400'
          }`}
        >
          <span className="flex items-start gap-2 min-w-0 flex-1">
            {errorInfo.kind === 'info' ? (
              <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span className="break-words">{errorInfo.message}</span>
          </span>
          {errorInfo.retryable && (
            <button
              type="button"
              onClick={retryLastAnalysis}
              disabled={Boolean(busyMode) || cooldownSeconds > 0}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-bold hover:bg-rose-500/30 disabled:opacity-50 shrink-0"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              {cooldownSeconds > 0 ? `Retry in ${cooldownSeconds}s` : 'Retry'}
            </button>
          )}
        </div>
      )}

      {analysisState === 'idle' && !report && !errorInfo && (
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 p-4 text-xs text-muted space-y-1.5">
          <div className="font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            Ready to inspect detailed ATS compatibility
          </div>
          <p className="leading-relaxed">
            {aiQuota?.available === false
              ? 'Run Free Format & Keyword Check (zero cost, deterministic) to view matched and missing keywords, formatting issues, and actionable improvement steps.'
              : 'Run Free Format & Keyword Check (zero AI quota cost) or Run AI ATS Analysis to view matched and missing keywords, formatting issues, and actionable improvement steps.'}
          </p>
        </div>
      )}

      {report && (
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              {reportSource === 'ai' ? 'AI ATS Compatibility Report' : 'Deterministic ATS Diagnostic'}
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-lg bg-card border border-border px-2.5 py-1 font-bold text-foreground">
                Estimated ATS: {report.atsScore}%{report.grade ? ` (${report.grade})` : ''}
              </span>
              {report.structureScore !== null && report.structureScore !== undefined && (
                <span className="rounded-lg bg-card border border-border px-2.5 py-1 font-semibold text-muted">
                  Structure: {report.structureScore}%
                </span>
              )}
              {report.sectionCompletenessScore !== null && report.sectionCompletenessScore !== undefined && (
                <span className="rounded-lg bg-card border border-border px-2.5 py-1 font-semibold text-muted">
                  Completeness: {report.sectionCompletenessScore}%
                </span>
              )}
              {report.formattingScore !== null && report.formattingScore !== undefined && (
                <span className="rounded-lg bg-card border border-border px-2.5 py-1 font-semibold text-muted">
                  Formatting: {report.formattingScore}%
                </span>
              )}
              {report.readabilityScore !== null && report.readabilityScore !== undefined && (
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

          {report.isPartial && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-2">
              <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Partial diagnostic data returned. Only verified fields from the server are shown.</span>
            </div>
          )}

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
                {report.criteriaBreakdown.map((item, idx) => {
                  const pct = Number.isFinite(Number(item?.score))
                    ? Math.min(100, Math.max(0, Number(item.score)))
                    : 0;
                  return (
                    <div key={item.id || idx} className="rounded-lg border border-border bg-surface p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground break-words">{item.label}</span>
                        <span className="font-mono font-medium text-primary-text tabular-nums shrink-0">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-background overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                      {item.explanation && <p className="text-[11px] text-muted">{item.explanation}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-card p-3 space-y-1.5">
              <div className="font-bold text-emerald-600 dark:text-emerald-500">
                Matched Keywords ({report.matchedKeywords?.length || 0})
              </div>
              {report.matchedKeywords?.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {report.matchedKeywords.map((kw, idx) => (
                    <span
                      key={`${kw}-${idx}`}
                      className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium break-words max-w-full"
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
              <div className="font-bold text-amber-600 dark:text-amber-500">
                Missing Keywords ({report.missingKeywords?.length || 0})
              </div>
              {report.missingKeywords?.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {report.missingKeywords.map((kw, idx) => (
                    <span
                      key={`${kw}-${idx}`}
                      className="rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-400 font-medium break-words max-w-full"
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
              <div className="font-bold text-emerald-700 dark:text-emerald-400">
                Assessed Skills Matching JD (Not Listed on This Resume Yet)
              </div>
              <p className="text-[11px] text-muted">
                You already passed Skill Assessments for these job keywords — add them under Skills if relevant (assessment passes do not count as work experience):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {report.assessedNotOnResumeMatches.map((m, idx) => (
                  <span
                    key={m.keyword || idx}
                    className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    {m.skillName || m.keyword} ({m.scorePercent ?? 'passed'}%)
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
                          {exp.role || 'Role'}{exp.company ? ` @ ${exp.company}` : ''}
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
                        <span className="font-semibold text-foreground">{proj.name || 'Project'}</span>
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
                  <li key={`${item.section || 'sec'}-${item.field || 'fld'}-${idx}`}>
                    {item.section && <span className="font-semibold text-foreground capitalize">{item.section}: </span>}
                    {item.message}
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
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0 break-words">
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
                      aria-hidden="true"
                    />
                    <div className="min-w-0 break-words">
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
                    <div key={idx} className="rounded-xl border border-border bg-card p-3 space-y-1 break-words">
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
