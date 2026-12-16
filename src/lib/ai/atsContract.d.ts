export type ATSGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F' | '—';

export type ATSAnalysisSource = 'deterministic' | 'ai';

export interface ATSBreakdownEntry {
  score: number;
  max: number;
}

export interface LocalATSScore {
  hasScore: boolean;
  total: number | null;
  grade: ATSGrade | string;
  breakdown: Record<string, ATSBreakdownEntry>;
  tips: string[];
  structureScore?: number | null;
  sectionCompletenessScore?: number | null;
  formattingScore?: number | null;
  readabilityScore?: number | null;
  keywordRelevanceScore?: number | null;
}

export interface ATSCriteriaItem {
  id: string;
  label: string;
  score: number;
  maxScore?: number;
  weightPercent?: number;
  explanation?: string;
}

export interface ATSKeywordCoverage {
  matchedCount: number;
  totalCount: number;
  percent: number | null;
}

export interface ATSAssessedSkillMatch {
  keyword: string;
  skillName: string;
  scorePercent?: number | null;
  proficiencyBand?: string;
}

export interface ATSRelevantExperience {
  id?: string;
  role: string;
  company?: string;
  matchedTerms?: string[];
  relevanceScore?: number;
  reason?: string;
}

export interface ATSRelevantProject {
  id?: string;
  name: string;
  matchedTerms?: string[];
  relevanceScore?: number;
  reason?: string;
}

export interface ATSMissingInfoItem {
  section: string;
  field: string;
  severity?: 'high' | 'medium' | 'low' | string;
  message: string;
}

export interface ATSFormattingIssue {
  severity?: 'high' | 'medium' | 'low' | string;
  section?: string;
  issue: string;
  fix?: string;
}

export interface ATSSectionIssue {
  section?: string;
  status?: 'missing' | 'warning' | string;
  message: string;
  fix?: string;
}

export interface ATSSuggestionObject {
  priority?: 'high' | 'medium' | 'low' | string;
  title: string;
  reason?: string;
  action?: string;
}

export type ATSSuggestion = string | ATSSuggestionObject;

export interface ATSAnalysisReport {
  schemaVersion: 1;
  source: ATSAnalysisSource;
  atsScore: number;
  total: number;
  grade: string;
  structureScore: number | null;
  sectionCompletenessScore: number | null;
  formattingScore: number | null;
  readabilityScore: number | null;
  keywordRelevanceScore: number | null;
  keywordMatchScore: number | null;
  scoreExplanation: string;
  matchedKeywords: string[];
  missingKeywords: string[];
  assessedNotOnResumeMatches: ATSAssessedSkillMatch[];
  relevantProjects: ATSRelevantProject[];
  relevantExperience: ATSRelevantExperience[];
  keywordCoverage: ATSKeywordCoverage;
  missingInformation: ATSMissingInfoItem[];
  formattingIssues: ATSFormattingIssue[];
  sectionIssues: ATSSectionIssue[];
  suggestions: ATSSuggestion[];
  criteriaBreakdown: ATSCriteriaItem[];
  readabilityMetrics: Record<string, unknown>;
  breakdown: Record<string, ATSBreakdownEntry>;
  disclaimer: string;
  isPartial: boolean;
}

export interface ATSReportParseResult {
  ok: boolean;
  isEmpty: boolean;
  isPartial: boolean;
  report: ATSAnalysisReport | null;
  error: string;
  aiUsage?: Record<string, unknown> | null;
}

export function computeAtsGrade(score: number): ATSGrade;
export function isResumeContentEmpty(resumeData: unknown): boolean;
export function normalizeLocalAtsScore(rawAts: unknown, resumeData?: unknown): LocalATSScore;
export function parseATSAnalysisResponse(
  rawResponse: unknown,
  expectedSource?: ATSAnalysisSource
): ATSReportParseResult;
