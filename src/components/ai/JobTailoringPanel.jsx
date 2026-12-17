import { useRef, useState } from 'react';
import {
  Sparkles,
  Loader2,
  Check,
  AlertCircle,
  RefreshCw,
  Target,
  CheckSquare,
  Square,
} from 'lucide-react';
import { apiAIDeterministic, apiAITailor } from '../../lib/api.js';
import { applyApprovedTailoringChanges } from '../../lib/ai/tailorHelpers.js';
import AIQuotaBadge from './AIQuotaBadge.jsx';

export default function JobTailoringPanel({
  data,
  user,
  token,
  aiQuota,
  onUpdateTargetMeta,
  onApplyTailoredResume,
  onQuotaUpdate,
  onRequireAuth,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [appliedBanner, setAppliedBanner] = useState('');
  const inFlightRef = useRef(false);

  const jdText = data?.meta?.targetJobDescription || '';
  const targetRole = data?.meta?.targetRole || '';

  const handleAnalyzeAndTailor = async () => {
    if (inFlightRef.current || busy) return;
    if (!token) {
      onRequireAuth?.();
      return;
    }
    if (jdText.trim().length < 30) {
      setError('Please paste a job description (at least 30 characters) to analyze and tailor your resume.');
      return;
    }
    inFlightRef.current = true;
    setBusy(true);
    setError('');
    setAppliedBanner('');
    try {
      let res;
      if (aiQuota?.available === false) {
        res = await apiAIDeterministic('tailor', { resumeData: data, jobDescription: jdText, targetRole });
      } else {
        try {
          res = await apiAITailor(data, jdText, targetRole);
        } catch (primaryErr) {
          if (primaryErr?.code === 'AI_UNAVAILABLE') {
            res = await apiAIDeterministic('tailor', { resumeData: data, jobDescription: jdText, targetRole });
          } else {
            throw primaryErr;
          }
        }
      }
      setResult(res);
      setSelectedIds(new Set((res.suggestedChanges || []).map((c) => c.id)));
      if (res?.aiUsage) onQuotaUpdate?.(res.aiUsage);
    } catch (err) {
      setError(err?.message || 'Unable to tailor resume for this job description.');
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const toggleChange = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleApplySelected = () => {
    if (!result?.suggestedChanges?.length || selectedIds.size === 0) return;
    const updatedResume = applyApprovedTailoringChanges(
      data,
      result.suggestedChanges,
      Array.from(selectedIds)
    );
    onApplyTailoredResume?.(updatedResume, selectedIds.size);
    setAppliedBanner(`Applied ${selectedIds.size} approved change(s). You can undo anytime with Ctrl/Cmd + Z.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            Job-Specific Resume Tailoring
          </h3>
          <p className="text-xs text-muted">
            Paste a target job posting. AI analyzes requirements against your actual resume and proposes changes for your approval.
          </p>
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
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-1">
            Target Job Title
          </label>
          <input
            type="text"
            value={targetRole}
            onChange={(e) => onUpdateTargetMeta?.({ targetRole: e.target.value })}
            placeholder="e.g. Full-Stack Software Engineer"
            className="w-full rounded-xl bg-background border border-border px-3 py-2 text-base sm:text-sm text-foreground outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-1">
            Target Job Description *
          </label>
          <textarea
            rows={5}
            value={jdText}
            onChange={(e) => onUpdateTargetMeta?.({ targetJobDescription: e.target.value })}
            placeholder="Paste full job responsibilities and requirements here..."
            className="w-full rounded-xl bg-background border border-border p-3 text-base sm:text-sm text-foreground outline-none focus:border-primary"
          />
        </div>

        <button
          type="button"
          onClick={handleAnalyzeAndTailor}
          disabled={busy}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 transition disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
          {busy ? 'Analyzing Job Fit...' : user ? 'Analyze & Suggest Tailoring' : 'Sign In to Tailor Resume'}
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-400 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 min-w-0 flex-1">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{error}</span>
          </span>
          <button
            type="button"
            onClick={handleAnalyzeAndTailor}
            disabled={busy}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-bold shrink-0"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry
          </button>
        </div>
      )}

      {appliedBanner && (
        <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          {appliedBanner}
        </div>
      )}

      {result && (
        <div className="space-y-4">
          {result.source === 'deterministic' && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              <strong>Zero-Cost Rule-Based Tailoring:</strong>{' '}
              {result.limitation || 'Suggestions were computed deterministically from your verified resume and job keywords without an external LLM.'}
            </div>
          )}
          {/* Role Requirements & Matched Strengths */}
          <div className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-sm text-foreground">
                {result.roleSummary?.detectedTitle || 'Role Analysis'}
                {result.roleSummary?.seniority ? ` • ${result.roleSummary.seniority}` : ''}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {result.baselineMatchScore !== null && result.baselineMatchScore !== undefined && (
                  <span className="rounded-lg bg-primary/10 border border-primary/25 px-2.5 py-1 font-bold text-primary">
                    Keyword Coverage: {result.baselineMatchScore}%
                    {result.keywordCoverage?.totalCount > 0
                      ? ` (${result.keywordCoverage.matchedCount}/${result.keywordCoverage.totalCount})`
                      : ''}
                  </span>
                )}
              </div>
            </div>

            {result.assessedNotOnResumeMatches?.length > 0 && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                <span className="font-bold">Verified Assessment Matches: </span>
                You already passed assessments for{' '}
                {result.assessedNotOnResumeMatches
                  .map((m) => `${m.skillName} (${m.scorePercent ?? 'passed'}%)`)
                  .join(', ')}
                . Add them to Skills if relevant to this role.
              </div>
            )}

            {(result.relevantExperience?.length > 0 || result.relevantProjects?.length > 0) && (
              <div className="grid sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-border bg-card p-2.5 space-y-1">
                  <div className="font-bold text-foreground text-[11px]">Relevant Experience</div>
                  {result.relevantExperience?.length > 0 ? (
                    result.relevantExperience.map((e, idx) => (
                      <div key={e.id || idx} className="text-[11px] text-muted">
                        <span className="font-semibold text-foreground">{e.role}{e.company ? ` @ ${e.company}` : ''}</span>
                        {e.matchedTerms?.length ? ` (${e.matchedTerms.slice(0, 4).join(', ')})` : ''}
                      </div>
                    ))
                  ) : (
                    <div className="text-[11px] text-muted">None directly overlapping JD terms yet.</div>
                  )}
                </div>
                <div className="rounded-xl border border-border bg-card p-2.5 space-y-1">
                  <div className="font-bold text-foreground text-[11px]">Relevant Projects</div>
                  {result.relevantProjects?.length > 0 ? (
                    result.relevantProjects.map((p, idx) => (
                      <div key={p.id || idx} className="text-[11px] text-muted">
                        <span className="font-semibold text-foreground">{p.name}</span>
                        {p.matchedTerms?.length ? ` (${p.matchedTerms.slice(0, 4).join(', ')})` : ''}
                      </div>
                    ))
                  ) : (
                    <div className="text-[11px] text-muted">None directly overlapping JD terms yet.</div>
                  )}
                </div>
              </div>
            )}

            {result.roleSummary?.keyRequirements?.length > 0 && (
              <div>
                <div className="font-bold text-foreground mb-1">Key Job Requirements</div>
                <ul className="list-disc pl-4 space-y-0.5 text-muted">
                  {result.roleSummary.keyRequirements.map((req, idx) => (
                    <li key={idx}>{req}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.matchedStrengths?.alignmentNotes && (
              <div className="rounded-xl border border-border bg-card p-3 text-muted">
                <span className="font-bold text-foreground">Your Profile Fit: </span>
                {result.matchedStrengths.alignmentNotes}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <div className="font-bold text-emerald-700 dark:text-emerald-400 mb-1">Matching Skills Found</div>
                <div className="flex flex-wrap gap-1">
                  {(result.matchedStrengths?.matchingSkills || []).map((sk) => (
                    <span key={sk} className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="font-bold text-amber-700 dark:text-amber-400 mb-1">Missing JD Keywords</div>
                <div className="flex flex-wrap gap-1">
                  {(result.missingKeywords || []).map((kw) => (
                    <span key={kw} className="rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Reviewable Suggested Changes */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-foreground">
                Suggested Resume Updates ({result.suggestedChanges?.length || 0})
              </div>
              {result.suggestedChanges?.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        selectedIds.size === result.suggestedChanges.length
                          ? new Set()
                          : new Set(result.suggestedChanges.map((c) => c.id))
                      )
                    }
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    {selectedIds.size === result.suggestedChanges.length ? 'Deselect All' : 'Select All'}
                  </button>
                  <button
                    type="button"
                    onClick={handleApplySelected}
                    disabled={selectedIds.size === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Apply Approved ({selectedIds.size})
                  </button>
                </div>
              )}
            </div>

            {(result.suggestedChanges || []).map((chg) => {
              const checked = selectedIds.has(chg.id);
              return (
                <div
                  key={chg.id}
                  className={`rounded-2xl border p-4 space-y-2.5 text-xs transition ${
                    checked ? 'border-primary/40 bg-primary/5' : 'border-border bg-surface-elevated'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleChange(chg.id)}
                    className="w-full flex items-center justify-between gap-2 text-left"
                  >
                    <div className="flex items-center gap-2 font-bold text-foreground text-sm">
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-primary shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-muted shrink-0" />
                      )}
                      <span>{chg.label}</span>
                    </div>
                    <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-bold uppercase text-muted">
                      {chg.targetSection}
                    </span>
                  </button>

                  {chg.originalText && (
                    <div className="rounded-xl border border-border bg-card p-2.5">
                      <div className="text-[10px] font-bold uppercase text-muted mb-1">Current</div>
                      <div className="text-muted whitespace-pre-wrap">{chg.originalText}</div>
                    </div>
                  )}

                  <div className="rounded-xl border border-primary/30 bg-background p-2.5">
                    <div className="text-[10px] font-bold uppercase text-primary mb-1">Proposed Improvement</div>
                    <div className="text-foreground whitespace-pre-wrap">{chg.suggestedText}</div>
                  </div>

                  <div className="text-muted">
                    <span className="font-bold text-foreground">Why this helps: </span>
                    {chg.reason}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
