import { calculateATSScore } from '../atsScore.js';

/**
 * Computes letter grade for a numeric 0-100 ATS score.
 * @param {number} score
 */
export function computeAtsGrade(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return '—';
  if (n >= 90) return 'A+';
  if (n >= 80) return 'A';
  if (n >= 70) return 'B';
  if (n >= 60) return 'C';
  if (n >= 50) return 'D';
  return 'F';
}

/**
 * Checks whether a Schema v2 resume draft has essentially no user-entered content yet.
 * Used only to display truthful empty-resume guidance (never to alter real scoring).
 * @param {any} resumeData
 * @returns {boolean}
 */
export function isResumeContentEmpty(resumeData) {
  if (!resumeData || typeof resumeData !== 'object') return true;
  const b = resumeData.basics && typeof resumeData.basics === 'object' ? resumeData.basics : {};
  const hasBasics = Boolean(
    String(b.fullName || '').trim() ||
    String(b.email || '').trim() ||
    String(b.phone || '').trim() ||
    String(b.headline || '').trim() ||
    String(b.linkedin || '').trim() ||
    String(b.github || '').trim() ||
    String(b.website || '').trim()
  );
  const hasSummary = Boolean(String(resumeData.summary?.content || '').trim());
  const hasExperience = Array.isArray(resumeData.experience) && resumeData.experience.length > 0;
  const hasProjects = Array.isArray(resumeData.projects) && resumeData.projects.length > 0;
  const hasEducation = Array.isArray(resumeData.education) && resumeData.education.length > 0;
  const hasSkills =
    Array.isArray(resumeData.skills) &&
    resumeData.skills.some((g) => Array.isArray(g?.items) && g.items.some((i) => String(i || '').trim()));
  const hasExtras =
    (Array.isArray(resumeData.certifications) && resumeData.certifications.length > 0) ||
    (Array.isArray(resumeData.achievements) && resumeData.achievements.length > 0);

  return !(hasBasics || hasSummary || hasExperience || hasProjects || hasEducation || hasSkills || hasExtras);
}

/**
 * Normalizes the live local ATS readiness summary safely without fabricating scores.
 * - If `rawAts` is omitted (`undefined`) and `resumeData` is provided, derives the real
 *   deterministic client score via `calculateATSScore(resumeData)`.
 * - If `rawAts` is malformed/incomplete (missing a finite `total`) or both inputs are absent,
 *   returns `{ hasScore: false, total: null, grade: '—', breakdown: {}, tips: [] }`.
 *
 * @param {any} rawAts
 * @param {any} [resumeData]
 */
export function normalizeLocalAtsScore(rawAts, resumeData) {
  let candidate = rawAts;
  if (candidate === undefined && resumeData && typeof resumeData === 'object') {
    candidate = calculateATSScore(resumeData);
  }

  if (!candidate || typeof candidate !== 'object') {
    return {
      hasScore: false,
      total: null,
      grade: '—',
      breakdown: {},
      tips: [],
      structureScore: null,
      sectionCompletenessScore: null,
      formattingScore: null,
      readabilityScore: null,
      keywordRelevanceScore: null,
    };
  }

  const rawTotal = candidate.total ?? candidate.atsScore;
  const numericTotal = typeof rawTotal === 'number' || typeof rawTotal === 'string' ? Number(rawTotal) : NaN;
  const hasScore = rawTotal !== null && rawTotal !== undefined && rawTotal !== '' && Number.isFinite(numericTotal);
  const total = hasScore ? Math.min(100, Math.max(0, Math.round(numericTotal))) : null;

  const rawBreakdown = candidate.breakdown && typeof candidate.breakdown === 'object' ? candidate.breakdown : {};
  const breakdown = {};
  for (const [key, entry] of Object.entries(rawBreakdown)) {
    if (!entry || typeof entry !== 'object') continue;
    const score = Number(entry.score);
    const max = Number(entry.max);
    if (Number.isFinite(score) && Number.isFinite(max) && max >= 0) {
      breakdown[key] = { score: Math.max(0, score), max };
    }
  }

  const tips = Array.isArray(candidate.tips)
    ? candidate.tips.filter((t) => typeof t === 'string' && t.trim())
    : [];

  const optScore = (val) => {
    if (val === null || val === undefined || val === '') return null;
    const num = Number(val);
    return Number.isFinite(num) ? Math.min(100, Math.max(0, Math.round(num))) : null;
  };

  const grade =
    typeof candidate.grade === 'string' && candidate.grade.trim()
      ? candidate.grade.trim()
      : hasScore
        ? computeAtsGrade(total)
        : '—';

  return {
    hasScore,
    total,
    grade,
    breakdown,
    tips,
    structureScore: optScore(candidate.structureScore),
    sectionCompletenessScore: optScore(candidate.sectionCompletenessScore),
    formattingScore: optScore(candidate.formattingScore),
    readabilityScore: optScore(candidate.readabilityScore),
    keywordRelevanceScore: optScore(candidate.keywordRelevanceScore),
  };
}

function toOptionalScore(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? Math.min(100, Math.max(0, Math.round(num))) : null;
}

function toStringList(val) {
  if (!Array.isArray(val)) return [];
  return val.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
}

/**
 * Unwraps, validates, and normalizes ATS diagnostic and AI analysis responses into one
 * consistent contract. Never fabricates scores when the backend payload is empty or invalid.
 *
 * @param {any} rawResponse
 * @param {'deterministic' | 'ai'} [expectedSource='deterministic']
 */
export function parseATSAnalysisResponse(rawResponse, expectedSource = 'deterministic') {
  if (!rawResponse || typeof rawResponse !== 'object') {
    return {
      ok: false,
      isEmpty: true,
      isPartial: false,
      report: null,
      error: 'No ATS analysis response was received from the server.',
      aiUsage: null,
    };
  }

  const aiUsage = rawResponse.aiUsage && typeof rawResponse.aiUsage === 'object' ? rawResponse.aiUsage : null;
  const payload =
    rawResponse.report && typeof rawResponse.report === 'object'
      ? rawResponse.report
      : rawResponse.diagnostic && typeof rawResponse.diagnostic === 'object'
        ? rawResponse.diagnostic
        : rawResponse;

  const rawScore = payload?.atsScore ?? payload?.total;
  const parsedScore = typeof rawScore === 'number' || typeof rawScore === 'string' ? Number(rawScore) : NaN;

  if (rawScore === null || rawScore === undefined || rawScore === '' || !Number.isFinite(parsedScore)) {
    return {
      ok: false,
      isEmpty: true,
      isPartial: false,
      report: null,
      error: 'Server returned an incomplete ATS report without a valid score.',
      aiUsage,
    };
  }

  const atsScore = Math.min(100, Math.max(0, Math.round(parsedScore)));
  const source = payload.source === 'ai' || expectedSource === 'ai' ? 'ai' : 'deterministic';

  const criteriaBreakdown = Array.isArray(payload.criteriaBreakdown)
    ? payload.criteriaBreakdown
        .filter((item) => item && typeof item === 'object')
        .map((item, idx) => {
          const itemScore = toOptionalScore(item.score);
          return {
            id: String(item.id || `criterion-${idx}`),
            label: String(item.label || `Criterion ${idx + 1}`),
            score: itemScore ?? 0,
            maxScore: toOptionalScore(item.maxScore) ?? 100,
            weightPercent: typeof item.weightPercent === 'number' ? item.weightPercent : undefined,
            explanation: typeof item.explanation === 'string' ? item.explanation : '',
          };
        })
    : [];

  const keywordCoverageRaw =
    payload.keywordCoverage && typeof payload.keywordCoverage === 'object' ? payload.keywordCoverage : null;
  const keywordCoverage = {
    matchedCount: Math.max(0, Math.floor(Number(keywordCoverageRaw?.matchedCount) || 0)),
    totalCount: Math.max(0, Math.floor(Number(keywordCoverageRaw?.totalCount) || 0)),
    percent: toOptionalScore(keywordCoverageRaw?.percent),
  };

  const breakdown = {};
  if (payload.breakdown && typeof payload.breakdown === 'object') {
    for (const [k, v] of Object.entries(payload.breakdown)) {
      if (v && typeof v === 'object' && Number.isFinite(Number(v.score)) && Number.isFinite(Number(v.max))) {
        breakdown[k] = { score: Math.max(0, Number(v.score)), max: Math.max(0, Number(v.max)) };
      }
    }
  }

  const isPartial = Boolean(
    !Array.isArray(payload.criteriaBreakdown) ||
    !Array.isArray(payload.matchedKeywords) ||
    !Array.isArray(payload.missingKeywords) ||
    typeof payload.scoreExplanation !== 'string' ||
    !payload.scoreExplanation.trim()
  );

  const report = {
    schemaVersion: 1,
    source,
    atsScore,
    total: atsScore,
    grade: typeof payload.grade === 'string' && payload.grade.trim() ? payload.grade.trim() : computeAtsGrade(atsScore),
    structureScore: toOptionalScore(payload.structureScore),
    sectionCompletenessScore: toOptionalScore(payload.sectionCompletenessScore),
    formattingScore: toOptionalScore(payload.formattingScore),
    readabilityScore: toOptionalScore(payload.readabilityScore),
    keywordRelevanceScore: toOptionalScore(payload.keywordRelevanceScore),
    keywordMatchScore: toOptionalScore(payload.keywordMatchScore),
    scoreExplanation: typeof payload.scoreExplanation === 'string' ? payload.scoreExplanation : '',
    matchedKeywords: toStringList(payload.matchedKeywords),
    missingKeywords: toStringList(payload.missingKeywords),
    assessedNotOnResumeMatches: Array.isArray(payload.assessedNotOnResumeMatches)
      ? payload.assessedNotOnResumeMatches.filter((m) => m && typeof m === 'object')
      : [],
    relevantProjects: Array.isArray(payload.relevantProjects)
      ? payload.relevantProjects.filter((p) => p && typeof p === 'object')
      : [],
    relevantExperience: Array.isArray(payload.relevantExperience)
      ? payload.relevantExperience.filter((e) => e && typeof e === 'object')
      : [],
    keywordCoverage,
    missingInformation: Array.isArray(payload.missingInformation)
      ? payload.missingInformation.filter((m) => m && typeof m === 'object')
      : [],
    formattingIssues: Array.isArray(payload.formattingIssues)
      ? payload.formattingIssues.filter((f) => f && typeof f === 'object')
      : [],
    sectionIssues: Array.isArray(payload.sectionIssues)
      ? payload.sectionIssues.filter((s) => s && typeof s === 'object')
      : [],
    suggestions: Array.isArray(payload.suggestions)
      ? payload.suggestions.filter((s) => typeof s === 'string' || (s && typeof s === 'object'))
      : [],
    criteriaBreakdown,
    readabilityMetrics:
      payload.readabilityMetrics && typeof payload.readabilityMetrics === 'object' ? payload.readabilityMetrics : {},
    breakdown,
    disclaimer: typeof payload.disclaimer === 'string' ? payload.disclaimer : '',
    isPartial,
  };

  return {
    ok: true,
    isEmpty: false,
    isPartial,
    report,
    error: '',
    aiUsage,
  };
}
