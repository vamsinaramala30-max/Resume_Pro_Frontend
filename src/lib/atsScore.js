import { normalizeResumePayload } from './resume/schemaV2.js';
import { textMentionsSkillToken } from './skills/skillEvidenceClient.js';

const WEIGHTS = {
  contactInfo: 15,
  summary: 15,
  experience: 25,
  projects: 15,
  education: 10,
  skills: 15,
  extras: 5,
};

const ACTION_VERB_REGEX = /^(accelerated|achieved|architected|automated|built|championed|collaborated|created|decreased|delivered|designed|developed|directed|drove|engineered|established|executed|expanded|generated|implemented|improved|increased|initiated|launched|led|managed|mentored|migrated|modernized|optimized|orchestrated|owned|pioneered|reduced|refactored|scaled|shipped|simplified|spearheaded|streamlined|transformed)/i;
const TWO_COLUMN_TEMPLATES = new Set(['modern', 'royal', 'luxury', 'creative', 'sleek']);

function countWords(str) {
  if (!str || typeof str !== 'string') return 0;
  return str.trim().split(/\s+/).filter(Boolean).length;
}

export function calculateATSScore(rawResume) {
  if (!rawResume || typeof rawResume !== 'object') {
    return {
      total: 0,
      breakdown: {},
      grade: 'F',
      tips: ['Start filling out your contact info, summary, and experience.'],
    };
  }

  const data = normalizeResumePayload(rawResume);
  const basics = data?.basics || {};
  const summary = data?.summary || {};
  const experience = Array.isArray(data?.experience) ? data.experience : [];
  const projects = Array.isArray(data?.projects) ? data.projects : [];
  const education = Array.isArray(data?.education) ? data.education : [];
  const skills = Array.isArray(data?.skills) ? data.skills : [];
  const certifications = Array.isArray(data?.certifications) ? data.certifications : [];
  const achievements = Array.isArray(data?.achievements) ? data.achievements : [];
  const tips = [];

  // Contact (15)
  let contactScore = 0;
  if (basics.fullName) contactScore += 4;
  else tips.push('Add your full name.');
  if (basics.email && basics.email.includes('@')) contactScore += 4;
  else tips.push('Add a valid email address.');
  if (basics.phone) contactScore += 3;
  if (basics.linkedin || basics.website || basics.github) contactScore += 4;
  else tips.push('Add a LinkedIn, GitHub, or portfolio link.');

  // Summary (15)
  let summaryScore = 0;
  const summaryWords = countWords(summary.content);
  if (summaryWords >= 25) summaryScore = 15;
  else if (summaryWords >= 12) summaryScore = 10;
  else if (summaryWords > 0) summaryScore = 5;
  else tips.push('Write a concise 2-4 sentence professional summary.');

  // Experience (25)
  let experienceScore = 0;
  if (experience.length > 0) {
    experienceScore += 10;
    const allBullets = experience.flatMap((e) => [e?.summary, ...(Array.isArray(e?.bullets) ? e.bullets : [])]).filter(Boolean);
    if (allBullets.length >= 4) experienceScore += 10;
    else if (allBullets.length >= 1) experienceScore += 5;
    else tips.push('Add bullet points under your work experience.');

    const hasMetrics = allBullets.some((b) => /\d+%|\$\d+|₹\d+|\d+\+/.test(b));
    if (hasMetrics) experienceScore += 5;
    else tips.push('Quantify achievements with numbers (%, ₹/$, scale).');
  } else {
    tips.push('Add at least one work experience or internship.');
  }

  // Projects (15)
  let projectsScore = 0;
  if (projects.length >= 2) projectsScore = 15;
  else if (projects.length === 1) projectsScore = 9;
  else tips.push('Include 1-3 key projects with measurable outcomes.');

  // Education (10)
  const educationScore = education.length > 0 ? 10 : 0;
  if (!educationScore) tips.push('Add your education credentials.');

  // Skills (15)
  const totalSkills = skills.reduce((acc, g) => acc + (Array.isArray(g?.items) ? g.items.length : 0), 0);
  let skillsScore = 0;
  if (totalSkills >= 10) skillsScore = 15;
  else if (totalSkills >= 5) skillsScore = 10;
  else if (totalSkills >= 1) skillsScore = 5;
  else tips.push('Add relevant technical and domain skills.');

  // Extras (5)
  const extrasScore = certifications.length > 0 || achievements.length > 0 ? 5 : 0;

  const total = Math.min(
    100,
    contactScore + summaryScore + experienceScore + projectsScore + educationScore + skillsScore + extrasScore
  );

  // Extended transparent diagnostic signals aligned with backend deterministic ATS analyzer
  const hidden = new Set(data?.meta?.hiddenSections || []);
  const design = data?.meta?.design || {};
  const expBullets = experience.flatMap((e) => (Array.isArray(e?.bullets) ? e.bullets : [])).filter(Boolean);
  const allListedSkills = skills.flatMap((g) => (Array.isArray(g?.items) ? g.items : [])).filter(Boolean);
  const backingText = [
    ...experience.flatMap((e) => [e?.role, e?.summary, ...(Array.isArray(e?.bullets) ? e.bullets : [])]),
    ...projects.flatMap((p) => [p?.name, p?.description, ...(Array.isArray(p?.techStack) ? p.techStack : []), ...(Array.isArray(p?.bullets) ? p.bullets : [])]),
  ]
    .filter(Boolean)
    .join(' ');
  const backedSkillsCount = allListedSkills.filter((s) => textMentionsSkillToken(backingText, s)).length;

  let formattingDeductions = 0;
  if (TWO_COLUMN_TEMPLATES.has(design.templateId || 'ats')) formattingDeductions += 8;
  if (basics.showPhoto && (design.templateId || 'ats') !== 'ats') formattingDeductions += 6;
  if (expBullets.some((b) => countWords(b) > 42)) formattingDeductions += 10;
  if (expBullets.some((b) => countWords(b) < 5)) formattingDeductions += 6;
  if (experience.some((e) => !e?.startDate && !e?.endDate && !e?.current)) formattingDeductions += 8;
  if (/\b(I|me|my|mine)\b/.test(summary.content || '')) formattingDeductions += 5;
  const formattingScore = Math.min(100, Math.max(30, 100 - formattingDeductions));

  const completeChecks = [
    Boolean(basics.fullName && basics.email),
    summaryWords >= 12 && !hidden.has('summary'),
    experience.length > 0 && !hidden.has('experience'),
    education.length > 0 && !hidden.has('education'),
    totalSkills >= 3 && !hidden.has('skills'),
    projects.length > 0 && !hidden.has('projects'),
  ];
  const sectionCompletenessScore = Math.round(
    (completeChecks.filter(Boolean).length / completeChecks.length) * 100
  );

  const actionVerbCount = expBullets.filter((b) => ACTION_VERB_REGEX.test(b.trim())).length;
  const readabilityPenalty =
    (expBullets.some((b) => countWords(b) > 42) ? 8 : 0) +
    (expBullets.some((b) => countWords(b) < 5) ? 5 : 0);
  const readabilityScore = Math.min(
    100,
    Math.max(25, total - readabilityPenalty + (actionVerbCount >= 3 ? 4 : 0))
  );
  const keywordRelevanceScore =
    totalSkills > 0
      ? Math.min(100, Math.round((backedSkillsCount / totalSkills) * 75 + (totalSkills >= 5 ? 25 : totalSkills * 5)))
      : 0;

  const breakdown = {
    contactInfo: { score: contactScore, max: WEIGHTS.contactInfo },
    summary: { score: summaryScore, max: WEIGHTS.summary },
    experience: { score: experienceScore, max: WEIGHTS.experience },
    projects: { score: projectsScore, max: WEIGHTS.projects },
    education: { score: educationScore, max: WEIGHTS.education },
    skills: { score: skillsScore, max: WEIGHTS.skills },
    extras: { score: extrasScore, max: WEIGHTS.extras },
  };

  let grade = 'F';
  if (total >= 90) grade = 'A+';
  else if (total >= 80) grade = 'A';
  else if (total >= 70) grade = 'B';
  else if (total >= 60) grade = 'C';
  else if (total >= 50) grade = 'D';

  return {
    total,
    breakdown,
    grade,
    tips,
    structureScore: total,
    sectionCompletenessScore,
    formattingScore,
    readabilityScore,
    keywordRelevanceScore,
  };
}

export function getScoreColor(score) {
  if (score >= 80) return '#22c55e';
  if (score >= 60) return '#f59e0b';
  return '#ef4444';
}

export function getGradeColor(grade) {
  if (String(grade).startsWith('A')) return '#22c55e';
  if (grade === 'B') return '#84cc16';
  if (grade === 'C') return '#f59e0b';
  if (grade === 'D') return '#f97316';
  return '#ef4444';
}
