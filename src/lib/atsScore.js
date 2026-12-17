import { normalizeResumePayload } from './resume/schemaV2.js';
import { textMentionsSkillToken } from './skills/skillEvidenceClient.js';

const ACTION_VERB_REGEX =
  /^(accelerated|achieved|architected|automated|built|championed|collaborated|created|decreased|delivered|designed|developed|directed|drove|engineered|established|executed|expanded|generated|implemented|improved|increased|initiated|launched|led|managed|mentored|migrated|modernized|optimized|orchestrated|owned|pioneered|reduced|refactored|scaled|shipped|simplified|spearheaded|streamlined|transformed)/i;
const METRIC_REGEX =
  /(\d+%|\$\s?\d+|₹\s?\d+|\d+\+|\d+x\b|\b\d{2,}\s*(ms|s|sec|mins|hours|days|users|customers|requests|rpm|qps|engineers|teams|clients|projects)\b)/i;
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
      structureScore: 0,
      sectionCompletenessScore: 0,
      formattingScore: 0,
      readabilityScore: 0,
      keywordRelevanceScore: 0,
    };
  }

  const data = normalizeResumePayload(rawResume);
  const basics = data?.basics || {};
  const summary = data?.summary || {};
  const hidden = new Set(data?.meta?.hiddenSections || []);
  const design = data?.meta?.design || {};
  const templateId = design.templateId || 'ats';

  const experience = hidden.has('experience') ? [] : Array.isArray(data?.experience) ? data.experience : [];
  const projects = hidden.has('projects') ? [] : Array.isArray(data?.projects) ? data.projects : [];
  const education = hidden.has('education') ? [] : Array.isArray(data?.education) ? data.education : [];
  const skills = hidden.has('skills') ? [] : Array.isArray(data?.skills) ? data.skills : [];
  const certifications = hidden.has('certifications')
    ? []
    : Array.isArray(data?.certifications)
      ? data.certifications
      : [];
  const achievements = hidden.has('achievements')
    ? []
    : Array.isArray(data?.achievements)
      ? data.achievements
      : [];

  const tips = [];
  let formattingDeductions = 0;
  let readabilityDeductions = 0;

  // 1. Contact & Header (15 pts)
  let contactScore = 0;
  if (basics.fullName) contactScore += 4;
  else tips.push('Add your full name.');
  if (basics.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(basics.email)) contactScore += 4;
  else tips.push('Add a valid email address.');
  if (basics.phone) contactScore += 3;
  else tips.push('Include a reachable phone number.');
  if (basics.linkedin || basics.website || basics.github || (basics.links || []).length > 0) contactScore += 4;
  else tips.push('Add a LinkedIn, GitHub, or portfolio link.');

  // 2. Summary (15 pts)
  let summaryScore = 0;
  const summaryWords = countWords(summary.content);
  if (!hidden.has('summary')) {
    if (summaryWords >= 20 && summaryWords <= 110) summaryScore = 15;
    else if (summaryWords >= 12) {
      summaryScore = 10;
      tips.push('Expand your summary slightly (aim for 20–90 words).');
    } else if (summaryWords > 0) {
      summaryScore = 5;
      tips.push('Write a concise 2-4 sentence professional summary.');
    } else {
      tips.push('Write a concise 2-4 sentence professional summary.');
    }
  }
  if (/\b(I|me|my|mine)\b/.test(summary.content || '')) {
    formattingDeductions += 5;
  }

  // 3. Experience (25 pts; entry-level weighting shifts to Projects/Education when 0 experience)
  const expBullets = experience.flatMap((e) => (Array.isArray(e?.bullets) ? e.bullets : [])).filter(Boolean);
  const expText = experience
    .flatMap((e) => [e?.summary, ...(Array.isArray(e?.bullets) ? e.bullets : []), ...(Array.isArray(e?.achievements) ? e.achievements : [])])
    .filter(Boolean);

  const isEntryLevelMode =
    !hidden.has('experience') &&
    experience.length === 0 &&
    (projects.length > 0 || education.length > 0);

  let experienceScore = 0;
  if (!hidden.has('experience') && experience.length > 0) {
    experienceScore += 9;
    if (expBullets.length >= 4) experienceScore += 6;
    else if (expBullets.length >= 1) {
      experienceScore += 3;
      tips.push('Aim for 3–5 achievement bullets per role.');
    } else {
      tips.push('Add bullet points under your work experience.');
    }

    const actionVerbCount = expBullets.filter((b) => ACTION_VERB_REGEX.test(b.trim())).length;
    if (expBullets.length > 0 && actionVerbCount / expBullets.length >= 0.5) {
      experienceScore += 5;
    } else if (expBullets.length > 0) {
      experienceScore += 2;
    }

    const metricCount = expText.filter((t) => METRIC_REGEX.test(t)).length;
    if (metricCount >= 2) experienceScore += 5;
    else if (metricCount === 1) experienceScore += 3;
    else tips.push('Quantify achievements with numbers (%, ₹/$, scale).');

    if (experience.some((e) => !e?.startDate && !e?.endDate && !e?.current)) {
      formattingDeductions += 8;
    }
  } else if (!hidden.has('experience') && !isEntryLevelMode) {
    tips.push('Add at least one work experience, internship, or practical project.');
  }

  // 4. Projects (15 pts standard, up to 30 pts in entry-level mode)
  const projBullets = projects.flatMap((p) => (Array.isArray(p?.bullets) ? p.bullets : [])).filter(Boolean);
  const projText = projects
    .flatMap((p) => [p?.description, ...(Array.isArray(p?.bullets) ? p.bullets : [])])
    .filter(Boolean);

  let projectsScore = 0;
  if (!hidden.has('projects')) {
    if (projects.length >= 2) projectsScore = 15;
    else if (projects.length === 1) projectsScore = 9;
    else tips.push('Include 1-3 key projects with tech stack and outcomes.');

    if (isEntryLevelMode && projects.length > 0) {
      if (projBullets.length >= 2 || projText.length >= 2) projectsScore += 7;
      else if (projBullets.length >= 1 || projText.length >= 1) projectsScore += 4;
      if (projects.some((p) => (p.techStack || []).length >= 2)) projectsScore += 4;
      if (projText.some((t) => METRIC_REGEX.test(t))) projectsScore += 4;
      projectsScore = Math.min(30, projectsScore);
    }
  }

  // 5. Education (10 pts standard, up to 15 pts in entry-level mode)
  let educationScore = 0;
  if (!hidden.has('education') && education.length > 0) {
    educationScore = 10;
    if (isEntryLevelMode) {
      const hasDetails = education.some((ed) => ed?.coursework || ed?.gradeValue || (ed?.highlights || []).length > 0);
      if (hasDetails) educationScore += 5;
    }
    if (education.some((ed) => !ed?.startDate && !ed?.endDate && !ed?.current)) {
      formattingDeductions += 4;
    }
  } else if (!hidden.has('education')) {
    tips.push('Add your education credentials.');
  }

  // 6. Skills (15 pts)
  const allListedSkills = skills.flatMap((g) => (Array.isArray(g?.items) ? g.items : [])).filter(Boolean);
  const totalSkills = allListedSkills.length;
  let skillsScore = 0;
  if (!hidden.has('skills')) {
    if (totalSkills >= 10) skillsScore = 15;
    else if (totalSkills >= 5) skillsScore = 10;
    else if (totalSkills >= 1) skillsScore = 5;
    else tips.push('Add relevant technical and domain skills.');
  }

  // 7. Extras (5 pts standard, 10 pts entry-level)
  const hasExtras = certifications.length > 0 || achievements.length > 0;
  const extrasScore = hasExtras ? (isEntryLevelMode ? 10 : 5) : 0;

  if (expBullets.some((b) => countWords(b) > 42)) {
    readabilityDeductions += 8;
    formattingDeductions += 10;
  }
  if (expBullets.some((b) => countWords(b) < 5)) {
    readabilityDeductions += 5;
    formattingDeductions += 6;
  }
  if (design.fontSizePt && (design.fontSizePt < 9 || design.fontSizePt > 12.5)) {
    readabilityDeductions += 5;
    formattingDeductions += 8;
  }
  if (design.lineHeight && design.lineHeight < 1.25) {
    readabilityDeductions += 4;
    formattingDeductions += 6;
  }
  if (TWO_COLUMN_TEMPLATES.has(templateId)) formattingDeductions += 8;
  if (basics.showPhoto && templateId !== 'ats') formattingDeductions += 6;

  const visibleTextParts = [
    basics.fullName,
    basics.headline,
    basics.location,
    hidden.has('summary') ? '' : summary.content,
    ...expText,
    ...projects.flatMap((p) => [p?.name, p?.description, ...(p?.techStack || []), ...(p?.bullets || [])]),
    ...education.flatMap((ed) => [ed?.degree, ed?.fieldOfStudy, ed?.institution, ed?.coursework]),
    ...allListedSkills,
    ...certifications.map((c) => c?.name),
    ...achievements.map((a) => a?.title),
  ].filter(Boolean);
  const totalWords = countWords(visibleTextParts.join(' '));

  const structureScore = Math.min(
    100,
    Math.max(0, contactScore + summaryScore + experienceScore + projectsScore + educationScore + skillsScore + extrasScore)
  );

  const completeChecks = [
    Boolean(basics.fullName && basics.email),
    summaryWords >= 12 && !hidden.has('summary'),
    (experience.length > 0 && !hidden.has('experience')) || isEntryLevelMode,
    education.length > 0 && !hidden.has('education'),
    totalSkills >= 3 && !hidden.has('skills'),
    projects.length > 0 && !hidden.has('projects'),
  ];
  const sectionCompletenessScore = Math.round(
    (completeChecks.filter(Boolean).length / completeChecks.length) * 100
  );

  const formattingScore = totalWords === 0 ? 0 : Math.min(100, Math.max(30, 100 - formattingDeductions));
  const readabilityScore =
    totalWords === 0
      ? 0
      : Math.min(
          100,
          Math.max(25, structureScore - readabilityDeductions + (summaryWords >= 20 && !hidden.has('summary') ? 5 : 0))
        );

  const backingText = [
    ...experience.flatMap((e) => [e?.role, e?.summary, ...(Array.isArray(e?.bullets) ? e.bullets : []), ...(Array.isArray(e?.achievements) ? e.achievements : [])]),
    ...projects.flatMap((p) => [p?.name, p?.description, ...(Array.isArray(p?.techStack) ? p.techStack : []), ...(Array.isArray(p?.bullets) ? p.bullets : [])]),
  ]
    .filter(Boolean)
    .join(' ');
  const backedSkillsCount = allListedSkills.filter((s) => textMentionsSkillToken(backingText, s)).length;
  const keywordRelevanceScore =
    totalSkills > 0
      ? Math.min(100, Math.round((backedSkillsCount / totalSkills) * 75 + (totalSkills >= 5 ? 25 : totalSkills * 5)))
      : 0;

  const total = Math.round(structureScore * 0.65 + readabilityScore * 0.35);

  const breakdown = {
    contact: { score: contactScore, max: 15 },
    summary: { score: summaryScore, max: 15 },
    experience: { score: experienceScore, max: isEntryLevelMode ? 0 : 25 },
    projects: { score: projectsScore, max: isEntryLevelMode ? 30 : 15 },
    education: { score: educationScore, max: isEntryLevelMode ? 15 : 10 },
    skills: { score: skillsScore, max: 15 },
    extras: { score: extrasScore, max: isEntryLevelMode ? 10 : 5 },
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
    structureScore,
    sectionCompletenessScore,
    formattingScore,
    readabilityScore,
    keywordRelevanceScore,
    isEntryLevelMode,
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
