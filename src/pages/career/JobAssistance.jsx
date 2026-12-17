import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  Briefcase,
  FileText,
  Mail,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  HelpCircle,
  Download,
  Save,
  Copy,
  Check,
  AlertCircle,
  Link2,
} from 'lucide-react';
import CareerWorkspaceNav from '../../components/career/CareerWorkspaceNav.jsx';
import AIQuotaBadge from '../../components/ai/AIQuotaBadge.jsx';
import {
  apiListApplications,
  apiListInterviews,
  apiMatchResumesToJob,
  apiGenerateInterviewPrep,
  apiUpdateApplication,
  apiUpdateInterview,
} from '../../lib/apiCareer.js';
import { apiGetMyResumes } from '../../lib/apiResume.js';
import {
  apiAICoverLetter,
  apiAIDeterministic,
  apiAIUsage,
  apiSaveCoverLetter,
} from '../../lib/api.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';
import { useSeo } from '../../lib/seo.js';

export default function JobAssistance() {
  useSeo({
    title: 'Job & Career Assistance | Resume PRO',
    description: 'Match saved job descriptions with resumes, identify skill gaps, draft job-specific cover letters, and prepare for interviews.',
  });

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { token } = useAuth();
  const { addToast } = useToasts();

  const [applications, setApplications] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedAppId, setSelectedAppId] = useState(searchParams.get('applicationId') || '');
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  // Match results
  const [matching, setMatching] = useState(false);
  const [matchResult, setMatchResult] = useState(null);

  // AI Quota
  const [aiQuota, setAiQuota] = useState({ usage: null, available: true, loading: false, error: '' });

  // Cover letter generator
  const [tone, setTone] = useState('professional');
  const [clBusy, setClBusy] = useState('');
  const [clError, setClError] = useState('');
  const [copiedCl, setCopiedCl] = useState(false);
  const [coverLetter, setCoverLetter] = useState(() => {
    const incoming = location.state?.coverLetter;
    if (incoming) {
      return {
        id: incoming.id || null,
        title: incoming.title || 'Cover Letter',
        subject: incoming.subject || '',
        greeting: incoming.greeting || 'Dear Hiring Manager,',
        body: incoming.body || '',
        signOff: incoming.signOff || 'Sincerely,',
        highlightsUsed: incoming.highlightsUsed || [],
      };
    }
    return {
      id: null,
      title: 'Job-Specific Cover Letter',
      subject: '',
      greeting: 'Dear Hiring Manager,',
      body: '',
      signOff: 'Sincerely,',
      highlightsUsed: [],
    };
  });

  // Interview Prep
  const [prepStage, setPrepStage] = useState('technical');
  const [prepLoading, setPrepLoading] = useState(false);
  const [prepError, setPrepError] = useState('');
  const [prepResult, setPrepResult] = useState(null);
  const [targetInterviewId, setTargetInterviewId] = useState('');

  const refreshQuota = useCallback(async () => {
    if (!token) return;
    setAiQuota((p) => ({ ...p, loading: true, error: '' }));
    try {
      const res = await apiAIUsage();
      setAiQuota({ usage: res.usage, available: Boolean(res.available), loading: false, error: '' });
    } catch (err) {
      setAiQuota((p) => ({ ...p, loading: false, error: err?.message || 'Unable to check AI quota.' }));
    }
  }, [token]);

  const loadWorkspace = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [appsRes, resList, ivRes] = await Promise.all([
        apiListApplications(),
        apiGetMyResumes({ token }).catch(() => []),
        apiListInterviews().catch(() => ({ interviews: [] })),
      ]);
      const apps = appsRes.applications || [];
      const resArr = Array.isArray(resList) ? resList : [];
      const ivArr = ivRes.interviews || [];

      setApplications(apps);
      setMigrationRequired(Boolean(appsRes.migrationRequired));
      setResumes(resArr);
      setInterviews(ivArr);

      const defaultResume = resArr.find((r) => r.isMaster) || resArr[0];
      if (defaultResume) {
        setSelectedResumeId((prev) => prev || defaultResume.id);
      }

      const paramAppId = searchParams.get('applicationId');
      if (paramAppId) {
        const found = apps.find((a) => a.id === paramAppId);
        if (found) {
          setSelectedAppId(found.id);
          setTargetRole(found.position || '');
          setCompanyName(found.company || '');
          setJobDescription(found.jobDescription || '');
          if (found.resumeId) setSelectedResumeId(found.resumeId);
        }
      }
    } catch (err) {
      if (err?.status === 401) navigate('/auth');
      else setError(err?.message || 'Unable to load Job Assistance workspace.');
    } finally {
      setLoading(false);
    }
  }, [token, navigate, searchParams]);

  useEffect(() => {
    loadWorkspace();
    refreshQuota();
  }, [loadWorkspace, refreshQuota]);

  const handleSelectApplication = (appId) => {
    setSelectedAppId(appId);
    const app = applications.find((a) => a.id === appId);
    if (app) {
      setTargetRole(app.position || '');
      setCompanyName(app.company || '');
      setJobDescription(app.jobDescription || '');
      if (app.resumeId) setSelectedResumeId(app.resumeId);
      setMatchResult(null);
      setPrepResult(null);
    }
  };

  const selectedResume = useMemo(
    () => resumes.find((r) => r.id === selectedResumeId) || resumes[0] || null,
    [resumes, selectedResumeId]
  );

  const runResumeMatch = async () => {
    if (!jobDescription.trim() && !targetRole.trim()) {
      addToast('error', 'Job Details Needed', 'Select a saved job or paste a job description / role.');
      return;
    }
    setMatching(true);
    try {
      const res = await apiMatchResumesToJob({
        applicationId: selectedAppId || undefined,
        jobDescription,
        targetRole,
        company: companyName,
      });
      setMatchResult(res);
      if (res?.recommendedResume?.resumeId && !selectedAppId) {
        setSelectedResumeId(res.recommendedResume.resumeId);
      }
    } catch (err) {
      addToast('error', 'Match Failed', err?.message || 'Could not analyze resume match.');
    } finally {
      setMatching(false);
    }
  };

  const handleLinkResumeToApp = async (resumeId) => {
    if (!selectedAppId) return;
    try {
      const res = await apiUpdateApplication(selectedAppId, { resumeId });
      setApplications((prev) => prev.map((a) => (a.id === selectedAppId ? res.application : a)));
      setSelectedResumeId(resumeId);
      addToast('success', 'Resume Linked', 'Connected selected resume to this job application.');
    } catch (err) {
      addToast('error', 'Link Failed', err?.message || 'Could not link resume.');
    }
  };

  const handleGenerateCoverLetter = async () => {
    if (!selectedResume?.payload) {
      addToast('error', 'Resume Required', 'Save at least one resume first so the cover letter stays grounded in your real experience.');
      return;
    }
    setClBusy('generate');
    setClError('');
    const payload = {
      resumeData: selectedResume.payload,
      jobDescription,
      targetRole: targetRole || selectedResume.payload?.basics?.headline || '',
      companyName,
      tone,
    };
    try {
      let res;
      if (aiQuota?.available === false) {
        res = await apiAIDeterministic('cover-letter', payload);
      } else {
        try {
          res = await apiAICoverLetter(payload);
        } catch (primaryErr) {
          if (primaryErr?.code === 'AI_UNAVAILABLE') {
            res = await apiAIDeterministic('cover-letter', payload);
          } else {
            throw primaryErr;
          }
        }
      }
      if (res?.aiUsage) setAiQuota((p) => ({ ...p, usage: res.aiUsage }));
      if (res?.coverLetter) {
        setCoverLetter({
          id: null,
          title: [targetRole, companyName].filter(Boolean).join(' — ') || 'Tailored Cover Letter',
          subject: res.coverLetter.subject || '',
          greeting: res.coverLetter.greeting || 'Dear Hiring Manager,',
          body: res.coverLetter.body || '',
          signOff: res.coverLetter.signOff || 'Sincerely,',
          highlightsUsed: res.coverLetter.highlightsUsed || [],
        });
        addToast(
          'success',
          res?.source === 'deterministic' ? 'Drafted (Rule-Based Mode)' : 'Cover Letter Drafted',
          res?.limitation || 'Review, edit, save, or export your letter.'
        );
      }
    } catch (err) {
      setClError(err?.message || 'Unable to generate cover letter.');
    } finally {
      setClBusy('');
    }
  };

  const handleSaveCoverLetter = async () => {
    if (!coverLetter.body.trim()) return;
    setClBusy('save');
    try {
      const res = await apiSaveCoverLetter({
        resumeId: selectedResume?.id || null,
        title: coverLetter.title || 'Cover Letter',
        targetRole,
        companyName,
        tone,
        subject: coverLetter.subject,
        greeting: coverLetter.greeting,
        body: coverLetter.body,
        signOff: coverLetter.signOff,
        highlightsUsed: coverLetter.highlightsUsed || [],
      });
      if (res?.coverLetter) {
        setCoverLetter((p) => ({ ...p, id: res.coverLetter.id }));
        if (selectedAppId) {
          await apiUpdateApplication(selectedAppId, { coverLetterId: res.coverLetter.id }).catch(() => {});
        }
        addToast('success', 'Cover Letter Saved', 'Saved to Documents and linked to this job.');
      }
    } catch (err) {
      addToast('error', 'Save Failed', err?.message || 'Unable to save cover letter.');
    } finally {
      setClBusy('');
    }
  };

  const handleGenerateInterviewPrep = async () => {
    if (!jobDescription.trim() && !targetRole.trim()) {
      addToast('error', 'Job Details Needed', 'Enter a job description or target role first.');
      return;
    }
    setPrepLoading(true);
    setPrepError('');
    try {
      const res = await apiGenerateInterviewPrep({
        resumeId: selectedResume?.id || undefined,
        applicationId: selectedAppId || undefined,
        jobDescription,
        company: companyName,
        position: targetRole,
        stage: prepStage,
        allowFallback: true,
      });
      if (res?.aiUsage) setAiQuota((p) => ({ ...p, usage: res.aiUsage }));
      setPrepResult(res);
    } catch (err) {
      setPrepError(err?.message || 'Unable to generate interview prep.');
    } finally {
      setPrepLoading(false);
    }
  };

  const handleSavePrepToInterview = async () => {
    if (!targetInterviewId || !prepResult?.questions?.length) return;
    try {
      await apiUpdateInterview(targetInterviewId, {
        prepQuestions: prepResult.questions,
      });
      addToast('success', 'Questions Saved', 'Attached prep questions to your scheduled interview.');
    } catch (err) {
      addToast('error', 'Save Failed', err?.message || 'Could not save questions to interview.');
    }
  };

  const activeRanked = useMemo(() => {
    if (!matchResult?.rankedResumes?.length) return null;
    return (
      matchResult.rankedResumes.find((r) => r.resumeId === selectedResume?.id) ||
      matchResult.recommendedResume
    );
  }, [matchResult, selectedResume]);

  return (
    <div className="w-full min-h-[75vh] py-4 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <CareerWorkspaceNav migrationRequired={migrationRequired} />

        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-44 rounded-2xl border border-border bg-card" />
            <div className="h-72 rounded-2xl border border-border bg-card" />
          </div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-error/30 bg-error/10 p-8 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-error mx-auto" />
            <p className="text-sm font-medium text-error">{error}</p>
            <button type="button" onClick={loadWorkspace} className="inline-flex items-center gap-1.5 rounded-lg border border-error/30 bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-hover">
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Integrity Notice & AI Quota */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3.5">
              <p className="text-xs text-muted">
                All resume recommendations, skill gaps, cover letters, and interview questions are grounded strictly in your saved resumes—no qualifications or outcomes are ever fabricated.
              </p>
              <AIQuotaBadge
                usage={aiQuota.usage}
                available={aiQuota.available}
                loading={aiQuota.loading}
                error={aiQuota.error}
                onRefresh={refreshQuota}
                compact
              />
            </div>

            {/* Job & Resume Connector */}
            <section className="rounded-2xl border border-border bg-card p-6 shadow-card space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-medium text-foreground flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-primary-text" />
                  1. Connect Job Opportunity &amp; Resume
                </h2>
                <button
                  type="button"
                  onClick={runResumeMatch}
                  disabled={matching}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors disabled:opacity-50 w-fit"
                >
                  {matching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {matching ? 'Analyzing...' : 'Recommend Resume & Check Gaps'}
                </button>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">Saved Job Application</label>
                  <select
                    aria-label="Saved job application"
                    value={selectedAppId}
                    onChange={(e) => handleSelectApplication(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                  >
                    <option value="">Custom Job Description</option>
                    {applications.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.position} @ {a.company}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">Target Role</label>
                  <input
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Senior Backend Engineer"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">Company</label>
                  <input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Acme Cloud"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">Selected Resume</label>
                  <select
                    aria-label="Selected resume"
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                  >
                    {resumes.length === 0 ? (
                      <option value="">No saved resumes yet</option>
                    ) : (
                      resumes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title || 'Untitled Resume'} ({r.atsScore || 0}% ATS)
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-muted mb-1">Job Description</label>
                <textarea
                  rows={5}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the job description or select a saved job above..."
                  className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                />
              </div>

              {/* Ranked Resume Recommendations & Deterministic Skill Gaps */}
              {matchResult && (
                <div className="pt-2 space-y-4 border-t border-border">
                  {matchResult.rankedResumes?.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border p-5 text-xs text-muted flex items-center justify-between">
                      <span>You do not have any saved resumes yet to rank against this role.</span>
                      <Link to="/builder" className="font-bold text-primary hover:underline">Create Resume →</Link>
                    </div>
                  ) : (
                    <div className="grid lg:grid-cols-2 gap-4">
                      <div className="space-y-2.5">
                        <h3 className="text-xs font-medium text-muted">
                          Recommended Existing Resumes
                        </h3>
                        {matchResult.rankedResumes.map((r, idx) => (
                          <div
                            key={r.resumeId}
                            className={`rounded-xl border p-4 space-y-2 ${
                              idx === 0 ? 'border-primary/40 bg-primary/5' : 'border-border bg-surface'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <FileText className="h-4 w-4 text-primary-text shrink-0" />
                                <span className="text-sm font-medium text-foreground truncate">{r.title}</span>
                                {idx === 0 && (
                                  <span className="rounded-md bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                                    Best Fit
                                  </span>
                                )}
                              </div>
                              <span className="text-sm font-mono font-medium text-primary-text tabular-nums">{r.matchScore}% match</span>
                            </div>
                            <ul className="text-xs text-muted list-disc pl-4 space-y-0.5">
                              {r.reasons.map((reason, i) => (
                                <li key={i}>{reason}</li>
                              ))}
                            </ul>
                            <div className="flex flex-wrap gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setSelectedResumeId(r.resumeId)}
                                className="rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-surface-hover"
                              >
                                {selectedResumeId === r.resumeId ? 'Selected' : 'Use This Resume'}
                              </button>
                              {selectedAppId && (
                                <button
                                  type="button"
                                  onClick={() => handleLinkResumeToApp(r.resumeId)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-primary/15 px-2.5 py-1 text-[11px] font-bold text-primary"
                                >
                                  <Link2 className="h-3 w-3" /> Link to Application
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {activeRanked && (
                        <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                          <h3 className="text-xs font-medium text-muted">
                            Skill &amp; Requirement Gap Check ({activeRanked.title})
                          </h3>

                          {activeRanked.keywordCoverage && (
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 font-bold text-primary-text">
                                Keyword Coverage: {activeRanked.keywordCoverage.percent ?? activeRanked.keywordMatchScore ?? 0}%
                                {activeRanked.keywordCoverage.totalCount > 0
                                  ? ` (${activeRanked.keywordCoverage.matchedCount}/${activeRanked.keywordCoverage.totalCount} JD terms)`
                                  : ''}
                              </span>
                              {activeRanked.formattingScore !== undefined && (
                                <span className="rounded-lg border border-border bg-card px-2 py-1 text-muted">
                                  Formatting: {activeRanked.formattingScore}%
                                </span>
                              )}
                              {activeRanked.readabilityScore !== undefined && (
                                <span className="rounded-lg border border-border bg-card px-2 py-1 text-muted">
                                  Readability: {activeRanked.readabilityScore}%
                                </span>
                              )}
                            </div>
                          )}

                          <div>
                            <div className="text-[11px] font-bold text-emerald-400 mb-1 flex items-center gap-1">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Matching Skills &amp; Keywords ({activeRanked.matchedKeywords.length})
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {activeRanked.matchedKeywords.length === 0 ? (
                                <span className="text-xs text-muted">None detected yet.</span>
                              ) : (
                                activeRanked.matchedKeywords.map((kw) => (
                                  <span key={kw} className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                                    {kw}
                                  </span>
                                ))
                              )}
                            </div>
                          </div>

                          <div>
                            <div className="text-[11px] font-bold text-amber-400 mb-1 flex items-center gap-1">
                              <AlertTriangle className="h-3.5 w-3.5" /> Missing Skills &amp; Keywords ({activeRanked.missingKeywords.length})
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {activeRanked.missingKeywords.length === 0 ? (
                                <span className="text-xs text-muted">No major keyword gaps found.</span>
                              ) : (
                                activeRanked.missingKeywords.map((kw) => (
                                  <span key={kw} className="rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                                    {kw}
                                  </span>
                                ))
                              )}
                            </div>
                          </div>

                          {activeRanked.assessedNotOnResumeMatches?.length > 0 && (
                            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-1">
                              <div className="font-bold text-emerald-400">
                                Assessed Skills Ready to Add ({activeRanked.assessedNotOnResumeMatches.length})
                              </div>
                              <p className="text-[11px] text-muted">
                                You already verified these skills in Skill Assessments, though they are not on this resume yet:{' '}
                                <span className="font-semibold text-foreground">
                                  {activeRanked.assessedNotOnResumeMatches
                                    .map((m) => `${m.skillName} (${m.scorePercent ?? 'passed'}%)`)
                                    .join(', ')}
                                </span>
                              </p>
                            </div>
                          )}

                          <div className="grid sm:grid-cols-2 gap-3">
                            <div className="rounded-xl border border-border bg-card p-3 space-y-1">
                              <div className="text-[11px] font-bold text-foreground">
                                Relevant Experience ({activeRanked.relevantExperience?.length || 0})
                              </div>
                              {activeRanked.relevantExperience?.length > 0 ? (
                                <ul className="space-y-1 text-[11px] text-muted">
                                  {activeRanked.relevantExperience.map((exp, idx) => (
                                    <li key={exp.id || idx}>
                                      <span className="font-semibold text-foreground">
                                        {exp.role}{exp.company ? ` @ ${exp.company}` : ''}
                                      </span>
                                      {exp.reason ? ` — ${exp.reason}` : ''}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[11px] text-muted">No experience bullets directly reference extracted JD keywords.</p>
                              )}
                            </div>
                            <div className="rounded-xl border border-border bg-card p-3 space-y-1">
                              <div className="text-[11px] font-bold text-foreground">
                                Relevant Projects ({activeRanked.relevantProjects?.length || 0})
                              </div>
                              {activeRanked.relevantProjects?.length > 0 ? (
                                <ul className="space-y-1 text-[11px] text-muted">
                                  {activeRanked.relevantProjects.map((proj, idx) => (
                                    <li key={proj.id || idx}>
                                      <span className="font-semibold text-foreground">{proj.name}</span>
                                      {proj.reason ? ` — ${proj.reason}` : ''}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[11px] text-muted">No project entries directly reference extracted JD keywords.</p>
                              )}
                            </div>
                          </div>

                          {activeRanked.areasToImprove?.length > 0 && (
                            <div>
                              <div className="text-[11px] font-bold text-foreground mb-1">
                                Areas to Improve
                              </div>
                              <ul className="list-disc pl-4 space-y-1 text-xs text-muted">
                                {activeRanked.areasToImprove.slice(0, 4).map((area, idx) => (
                                  <li key={idx}>
                                    <span className="font-semibold text-foreground">{area.title}:</span>{' '}
                                    {area.action || area.reason}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {activeRanked.missingRequirements?.length > 0 && (
                            <div>
                              <div className="text-[11px] font-bold text-foreground mb-1">
                                Unmatched JD Requirements to Address
                              </div>
                              <ul className="list-disc pl-4 space-y-1 text-xs text-muted">
                                {activeRanked.missingRequirements.map((req, idx) => (
                                  <li key={idx}>{req}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Bottom Grid: Phase 4 Cover Letter Generator + AI Interview Prep */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Job-Specific Cover Letter */}
              <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-medium text-foreground flex items-center gap-2">
                    <Mail className="h-4 w-4 text-primary-text" aria-hidden="true" />
                    2. Tailored Cover Letter
                  </h2>
                  <select
                    aria-label="Cover letter tone"
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="min-h-[40px] rounded-lg border border-border bg-surface px-2.5 py-1.5 text-base sm:text-xs font-medium text-foreground"
                  >
                    <option value="professional">Professional</option>
                    <option value="enthusiastic">Enthusiastic</option>
                    <option value="concise">Concise</option>
                    <option value="executive">Executive</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateCoverLetter}
                  disabled={Boolean(clBusy) || !selectedResume}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
                >
                  {clBusy === 'generate' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {clBusy === 'generate' ? 'Drafting...' : 'Generate Tailored Cover Letter'}
                </button>

                {clError && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
                    {clError}
                  </div>
                )}

                <div className="space-y-2.5">
                  <input
                    aria-label="Cover letter title"
                    value={coverLetter.title}
                    onChange={(e) => setCoverLetter((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Saved Cover Letter Title"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-foreground"
                  />
                  <input
                    aria-label="Email subject"
                    value={coverLetter.subject}
                    onChange={(e) => setCoverLetter((p) => ({ ...p, subject: e.target.value }))}
                    placeholder="Email Subject"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                  <textarea
                    rows={8}
                    aria-label="Cover letter body"
                    value={coverLetter.body}
                    onChange={(e) => setCoverLetter((p) => ({ ...p, body: e.target.value }))}
                    placeholder="Generated cover letter paragraphs will appear here..."
                    className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground leading-relaxed"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(clBusy) || !coverLetter.body.trim()}
                    onClick={handleSaveCoverLetter}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5 text-primary" /> Save &amp; Link
                  </button>
                  <button
                    type="button"
                    disabled={!coverLetter.body.trim()}
                    onClick={async () => {
                      await navigator.clipboard.writeText(
                        [coverLetter.subject ? `Subject: ${coverLetter.subject}` : '', coverLetter.greeting, coverLetter.body, coverLetter.signOff]
                          .filter(Boolean)
                          .join('\n\n')
                      );
                      setCopiedCl(true);
                      setTimeout(() => setCopiedCl(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground disabled:opacity-50"
                  >
                    {copiedCl ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-primary" />}
                    {copiedCl ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    disabled={!coverLetter.body.trim()}
                    onClick={async () => {
                      const { exportCoverLetterToPdf } = await import('../../lib/export/coverLetterExporter.js');
                      await exportCoverLetterToPdf(coverLetter, { candidate: selectedResume?.payload?.basics });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" /> PDF
                  </button>
                  <button
                    type="button"
                    disabled={!coverLetter.body.trim()}
                    onClick={async () => {
                      const { exportCoverLetterToDocx } = await import('../../lib/export/coverLetterExporter.js');
                      await exportCoverLetterToDocx(coverLetter, { candidate: selectedResume?.payload?.basics });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" /> DOCX
                  </button>
                </div>
              </section>

              {/* Interview Preparation Questions & Experience Gap Coaching */}
              <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-medium text-foreground flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-primary-text" aria-hidden="true" />
                    3. Interview Prep &amp; Experience Gap Coach
                  </h2>
                  <select
                    aria-label="Interview stage"
                    value={prepStage}
                    onChange={(e) => setPrepStage(e.target.value)}
                    className="min-h-[40px] rounded-lg border border-border bg-surface px-2.5 py-1.5 text-base sm:text-xs font-medium text-foreground"
                  >
                    <option value="recruiter_screen">Recruiter Screen</option>
                    <option value="technical">Technical</option>
                    <option value="system_design">System Design</option>
                    <option value="behavioral">Behavioral</option>
                    <option value="hiring_manager">Hiring Manager</option>
                    <option value="final">Final Round</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateInterviewPrep}
                  disabled={prepLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
                >
                  {prepLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {prepLoading ? 'Generating Prep...' : 'Generate Interview Questions & Gap Plan'}
                </button>

                {prepError && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
                    {prepError}
                  </div>
                )}

                {!prepResult ? (
                  <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted">
                    Generate tailored technical, behavioral, and gap-probe interview questions grounded in your actual resume and target job description.
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[540px] overflow-y-auto pr-1">
                    {prepResult.source === 'deterministic' && (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                        <strong>Zero-Cost Rule-Based Prep:</strong>{' '}
                        {prepResult.limitation || 'Questions were derived deterministically from your resume and JD without an external LLM.'}
                      </div>
                    )}
                    {interviews.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface-elevated p-3 text-xs">
                        <select
                          aria-label="Target interview"
                          value={targetInterviewId}
                          onChange={(e) => setTargetInterviewId(e.target.value)}
                          className="w-full sm:w-auto sm:min-w-[200px] min-w-0 min-h-[40px] flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-base sm:text-xs text-foreground"
                        >
                          <option value="">Attach questions to scheduled interview...</option>
                          {interviews.map((iv) => (
                            <option key={iv.id} value={iv.id}>
                              {iv.company} — {iv.position} ({new Date(iv.scheduledAt).toLocaleDateString()})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!targetInterviewId}
                          onClick={handleSavePrepToInterview}
                          className="min-h-[40px] w-full sm:w-auto rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-50"
                        >
                          Save to Interview
                        </button>
                      </div>
                    )}

                    {prepResult.experienceGaps?.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-medium text-primary-text">
                          Experience Requirements &amp; Honest Mitigations
                        </div>
                        {prepResult.experienceGaps.map((g, i) => (
                          <div key={i} className="rounded-xl border border-primary/25 bg-primary/5 p-3 text-xs space-y-1">
                            <div className="font-medium text-foreground">{g.requirement}</div>
                            <div className="text-muted">{g.gapSummary}</div>
                            <div className="text-emerald-700 dark:text-emerald-400">Truthful angle: {g.truthfulMitigation}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <div className="text-xs font-medium text-muted">
                        Practice Questions ({prepResult.questions?.length || 0})
                      </div>
                      {(prepResult.questions || []).map((q, idx) => (
                        <div key={q.id || idx} className="rounded-xl border border-border bg-surface-elevated p-3.5 text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-md bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                              {q.category}
                            </span>
                            <span className="text-[10px] text-muted">{q.focusArea}</span>
                          </div>
                          <div className="font-bold text-foreground">{q.question}</div>
                          {q.suggestedTalkingPoints?.length > 0 && (
                            <ul className="list-disc pl-4 text-muted space-y-0.5">
                              {q.suggestedTalkingPoints.map((pt, pIdx) => (
                                <li key={pIdx}>{pt}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
