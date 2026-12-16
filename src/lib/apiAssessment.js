import { apiRequest } from './apiClient.js';

export const EDUCATION_LEVEL_OPTIONS = [
  { value: 'high_school', label: 'High School / Secondary' },
  { value: 'associate', label: 'Associate Degree / Diploma' },
  { value: 'bachelor', label: "Bachelor's Degree (B.Tech / B.Sc / B.A)" },
  { value: 'master', label: "Master's Degree (M.Tech / M.Sc / MBA)" },
  { value: 'doctorate', label: 'Doctorate (Ph.D.)' },
  { value: 'bootcamp', label: 'Coding Bootcamp / Professional Certificate' },
  { value: 'self_taught', label: 'Self-Taught / Independent Portfolio' },
  { value: 'other', label: 'Other' },
];

export const EXPERIENCE_LEVEL_OPTIONS = [
  { value: 'student', label: 'Student / Academic', hint: '0 years · Learning & internships' },
  { value: 'entry', label: 'Entry Level / Junior', hint: '0–2 years · Early career' },
  { value: 'mid', label: 'Mid-Level', hint: '2–5 years · Independent contributor' },
  { value: 'senior', label: 'Senior', hint: '5–8 years · Architecture & mentoring' },
  { value: 'lead', label: 'Lead / Staff / Principal', hint: '8+ years · Technical leadership' },
];

export const DIFFICULTY_OPTIONS = [
  {
    value: 'comprehensive',
    label: 'Comprehensive (Recommended)',
    description: 'Balanced mix across Beginner, Intermediate, and Advanced questions.',
  },
  {
    value: 'beginner',
    label: 'Beginner',
    description: 'Core fundamentals, syntax, and essential concepts.',
  },
  {
    value: 'intermediate',
    label: 'Intermediate',
    description: 'Applied patterns, debugging, performance, and trade-offs.',
  },
  {
    value: 'advanced',
    label: 'Advanced',
    description: 'Deep internals, concurrency, security, and production design.',
  },
];

export const PROFICIENCY_META = {
  Advanced: {
    badgeVariant: 'emerald',
    barClass: 'bg-emerald-500',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    description: 'Mastery across complex scenarios, edge cases, and practical execution.',
  },
  Proficient: {
    badgeVariant: 'blue',
    barClass: 'bg-sky-500',
    textClass: 'text-sky-700 dark:text-sky-300',
    description: 'Solid production readiness with reliable understanding of core and applied topics.',
  },
  Developing: {
    badgeVariant: 'gold',
    barClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-300',
    description: 'Foundational grasp established; focused practice on deeper patterns recommended.',
  },
  Foundation: {
    badgeVariant: 'red',
    barClass: 'bg-rose-500',
    textClass: 'text-rose-700 dark:text-rose-300',
    description: 'Early baseline; review core concepts and retake to strengthen readiness.',
  },
};

export const REQUIREMENT_STATUS_META = {
  completed: { label: 'Completed', variant: 'emerald' },
  in_progress: { label: 'In Progress', variant: 'blue' },
  failed: { label: 'Needs Retake', variant: 'red' },
  pending: { label: 'Pending', variant: 'amber' },
};

export const QUESTION_TYPE_LABELS = {
  mcq: 'Multiple Choice',
  multi_select: 'Multi-Select',
  conceptual: 'Conceptual Analysis',
  coding: 'Coding Challenge',
  debugging: 'Debugging Task',
  scenario: 'Scenario Decision',
};

export function formatDurationSeconds(totalSeconds = 0) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${String(remMins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export async function apiGetAssessmentCatalog({ kind = '', category = '', search = '' } = {}) {
  const params = new URLSearchParams();
  if (kind) params.set('kind', kind);
  if (category) params.set('category', category);
  if (search) params.set('search', search);
  const qs = params.toString();
  return apiRequest(`/assessments/catalog${qs ? `?${qs}` : ''}`, { method: 'GET', auth: true });
}

export async function apiGetAssessmentGate() {
  return apiRequest('/assessments/gate', { method: 'GET', auth: true });
}

export async function apiGetCareerOnboarding() {
  return apiRequest('/assessments/onboarding', { method: 'GET', auth: true });
}

export async function apiSaveCareerOnboarding(payload) {
  return apiRequest('/assessments/onboarding', {
    method: 'PUT',
    auth: true,
    body: payload,
  });
}

export async function apiAddAssessmentSkills({ skillIds, targetDifficulty = 'comprehensive', syncToCareerProfile = true }) {
  return apiRequest('/assessments/skills', {
    method: 'POST',
    auth: true,
    body: { skillIds, targetDifficulty, syncToCareerProfile },
  });
}

export async function apiRemovePendingAssessmentSkill(skillId) {
  return apiRequest(`/assessments/skills/${encodeURIComponent(skillId)}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function apiGetAssessmentDashboard() {
  return apiRequest('/assessments/dashboard', { method: 'GET', auth: true });
}

export async function apiStartSkillAssessment(skillId, { difficultyMode = 'comprehensive', forceNew = false } = {}) {
  return apiRequest(`/assessments/skills/${encodeURIComponent(skillId)}/start`, {
    method: 'POST',
    auth: true,
    body: { difficultyMode, forceNew },
  });
}

export async function apiRetakeSkillAssessment(skillId, { difficultyMode = 'comprehensive' } = {}) {
  return apiRequest(`/assessments/skills/${encodeURIComponent(skillId)}/retake`, {
    method: 'POST',
    auth: true,
    body: { difficultyMode },
  });
}

export async function apiGetAssessmentAttempt(attemptId) {
  return apiRequest(`/assessments/attempts/${encodeURIComponent(attemptId)}`, {
    method: 'GET',
    auth: true,
  });
}

export async function apiSaveAssessmentAnswers(attemptId, { currentQuestionIndex, answers = [] }) {
  return apiRequest(`/assessments/attempts/${encodeURIComponent(attemptId)}/answers`, {
    method: 'PUT',
    auth: true,
    body: { currentQuestionIndex, answers },
  });
}

export async function apiSubmitAssessmentAttempt(attemptId, { currentQuestionIndex, answers = [] } = {}) {
  return apiRequest(`/assessments/attempts/${encodeURIComponent(attemptId)}/submit`, {
    method: 'POST',
    auth: true,
    body: { currentQuestionIndex, answers },
  });
}

export async function apiGetAssessmentResult(attemptId) {
  return apiRequest(`/assessments/attempts/${encodeURIComponent(attemptId)}/result`, {
    method: 'GET',
    auth: true,
  });
}

export async function apiGetAssessmentHistory(skillId = '') {
  const qs = skillId ? `?skillId=${encodeURIComponent(skillId)}` : '';
  return apiRequest(`/assessments/history${qs}`, { method: 'GET', auth: true });
}
