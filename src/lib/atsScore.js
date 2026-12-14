import { normalizeResumePayload } from './resume/schemaV2.js';

const WEIGHTS = {
  contactInfo: 15,
  summary: 15,
  experience: 25,
  projects: 15,
  education: 10,
  skills: 15,
  extras: 5,
};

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
  const tips = [];

  // Contact (15)
  let contactScore = 0;
  if (data.basics.fullName) contactScore += 4;
  else tips.push('Add your full name.');
  if (data.basics.email && data.basics.email.includes('@')) contactScore += 4;
  else tips.push('Add a valid email address.');
  if (data.basics.phone) contactScore += 3;
  if (data.basics.linkedin || data.basics.website || data.basics.github) contactScore += 4;
  else tips.push('Add a LinkedIn, GitHub, or portfolio link.');

  // Summary (15)
  let summaryScore = 0;
  const summaryWords = countWords(data.summary.content);
  if (summaryWords >= 25) summaryScore = 15;
  else if (summaryWords >= 12) summaryScore = 10;
  else if (summaryWords > 0) summaryScore = 5;
  else tips.push('Write a concise 2-4 sentence professional summary.');

  // Experience (25)
  let experienceScore = 0;
  if (data.experience.length > 0) {
    experienceScore += 10;
    const allBullets = data.experience.flatMap((e) => [e.summary, ...(e.bullets || [])]).filter(Boolean);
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
  if (data.projects.length >= 2) projectsScore = 15;
  else if (data.projects.length === 1) projectsScore = 9;
  else tips.push('Include 1-3 key projects with measurable outcomes.');

  // Education (10)
  const educationScore = data.education.length > 0 ? 10 : 0;
  if (!educationScore) tips.push('Add your education credentials.');

  // Skills (15)
  const totalSkills = data.skills.reduce((acc, g) => acc + (g.items?.length || 0), 0);
  let skillsScore = 0;
  if (totalSkills >= 10) skillsScore = 15;
  else if (totalSkills >= 5) skillsScore = 10;
  else if (totalSkills >= 1) skillsScore = 5;
  else tips.push('Add relevant technical and domain skills.');

  // Extras (5)
  const extrasScore = data.certifications.length > 0 || data.achievements.length > 0 ? 5 : 0;

  const total = Math.min(
    100,
    contactScore + summaryScore + experienceScore + projectsScore + educationScore + skillsScore + extrasScore
  );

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

  return { total, breakdown, grade, tips };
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
