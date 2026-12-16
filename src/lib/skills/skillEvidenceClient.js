/**
 * Client-side skill evidence & ATS diagnostic helpers.
 * Mirrors backend skillEvidence.service.js so Career Profile, Skills Hub,
 * and Resume Builder consistently distinguish assessed, project-supported,
 * experience-supported, pending, and self-reported skills without fabricating experience.
 */

const SKILL_ALIASES = new Map([
  ['js', 'javascript'],
  ['ecmascript', 'javascript'],
  ['ts', 'typescript'],
  ['reactjs', 'react'],
  ['react.js', 'react'],
  ['nodejs', 'node.js'],
  ['node', 'node.js'],
  ['expressjs', 'express'],
  ['nextjs', 'next.js'],
  ['vuejs', 'vue.js'],
  ['postgres', 'postgresql'],
  ['mongo', 'mongodb'],
  ['k8s', 'kubernetes'],
  ['tailwind', 'tailwind css'],
  ['tailwindcss', 'tailwind css'],
  ['html5', 'html'],
  ['css3', 'css'],
  ['rest api', 'rest apis'],
  ['restful apis', 'rest apis'],
  ['cicd', 'ci/cd'],
  ['ci cd', 'ci/cd'],
  ['amazon web services', 'aws'],
  ['google cloud platform', 'gcp'],
]);

export function cleanSkillLabel(val = '') {
  return String(val || '').replace(/\s+/g, ' ').trim();
}

export function normalizeSkillToken(val = '') {
  const cleaned = cleanSkillLabel(val).toLowerCase();
  if (!cleaned) return '';
  if (SKILL_ALIASES.has(cleaned)) return SKILL_ALIASES.get(cleaned);
  const compact = cleaned.replace(/[._-]/g, '');
  if (SKILL_ALIASES.has(compact)) return SKILL_ALIASES.get(compact);
  return cleaned;
}

export function textMentionsSkillToken(text = '', skillName = '') {
  const haystack = String(text || '').toLowerCase();
  const canonical = normalizeSkillToken(skillName);
  const raw = cleanSkillLabel(skillName).toLowerCase();
  if (!haystack || (!canonical && !raw)) return false;

  const candidates = new Set([raw, canonical].filter(Boolean));
  for (const [alias, target] of SKILL_ALIASES.entries()) {
    if (target === canonical) candidates.add(alias);
  }

  for (const candidate of candidates) {
    const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(
      `(^|[^a-z0-9+#.])${escaped}(?=$|[^a-z0-9+#.]|\\.(?=\\s|$|[,;:!?)]))`,
      'i'
    );
    if (rx.test(haystack)) return true;
  }
  return false;
}

function getResumeSkillsList(resume = null) {
  const groups = Array.isArray(resume?.skills) ? resume.skills : [];
  const names = [];
  for (const g of groups) {
    if (typeof g === 'string') {
      const cleaned = cleanSkillLabel(g);
      if (cleaned) names.push(cleaned);
      continue;
    }
    for (const item of Array.isArray(g?.items) ? g.items : []) {
      const cleaned = cleanSkillLabel(typeof item === 'object' ? item?.name : item);
      if (cleaned) names.push(cleaned);
    }
  }
  return Array.from(new Set(names));
}

function getProfileSkillsList(profile = null) {
  const groups = Array.isArray(profile?.skills) ? profile.skills : [];
  const names = [];
  for (const g of groups) {
    for (const item of Array.isArray(g?.items) ? g.items : []) {
      const cleaned = cleanSkillLabel(typeof item === 'object' ? item?.name : item);
      if (cleaned) names.push(cleaned);
    }
    for (const entry of Array.isArray(g?.entries) ? g.entries : []) {
      const cleaned = cleanSkillLabel(entry?.name);
      if (cleaned) names.push(cleaned);
    }
  }
  return Array.from(new Set(names));
}

/**
 * Classifies skills across assessments, projects, experience, career profile, and active resume.
 * Never infers work experience from passing an assessment.
 */
export function classifyClientSkillEvidence({
  resume = null,
  profile = null,
  requirements = [],
  assessmentResults = [],
  catalog = [],
  backendSkillEvidence = null,
} = {}) {
  const baseSource = backendSkillEvidence || {};
  const assessedByKey = new Map();
  const pendingByKey = new Map();

  for (const item of baseSource.assessed || []) {
    const key = normalizeSkillToken(item.name);
    if (key) assessedByKey.set(key, item);
  }
  for (const item of baseSource.pendingAssessment || []) {
    const key = normalizeSkillToken(item.name || item.skillName);
    if (key && !assessedByKey.has(key)) pendingByKey.set(key, item);
  }

  const catalogById = new Map((Array.isArray(catalog) ? catalog : []).map((c) => [c.id, c]));
  const catalogByKey = new Map();
  for (const c of Array.isArray(catalog) ? catalog : []) {
    const key = normalizeSkillToken(c.name || c.slug);
    if (key && !catalogByKey.has(key)) catalogByKey.set(key, c);
  }

  const bestPassedBySkillId = new Map();
  const latestResultBySkillId = new Map();
  for (const res of Array.isArray(assessmentResults) ? assessmentResults : []) {
    if (!res?.skillId) continue;
    if (!latestResultBySkillId.has(res.skillId)) latestResultBySkillId.set(res.skillId, res);
    if (res.passed) {
      const prev = bestPassedBySkillId.get(res.skillId);
      if (!prev || Number(res.scorePercent || 0) > Number(prev.scorePercent || 0)) {
        bestPassedBySkillId.set(res.skillId, res);
      }
    }
  }

  for (const req of Array.isArray(requirements) ? requirements : []) {
    const skillObj = catalogById.get(req.skillId) || req.skill || {};
    const name = cleanSkillLabel(req.skillName || skillObj.name || '');
    const key = normalizeSkillToken(name);
    if (!key) continue;
    const latest = latestResultBySkillId.get(req.skillId);
    const bestPassed = bestPassedBySkillId.get(req.skillId);

    if (req.status === 'completed') {
      if (!assessedByKey.has(key)) {
        assessedByKey.set(key, {
          skillId: req.skillId,
          name,
          isAssessed: true,
          bestScorePercent: req.bestScorePercent ?? bestPassed?.scorePercent ?? null,
          latestScorePercent: req.latestScorePercent ?? latest?.scorePercent ?? null,
          proficiencyBand:
            req.bestProficiencyLevel ||
            req.proficiencyBand ||
            bestPassed?.proficiencyLevel ||
            bestPassed?.proficiencyBand ||
            'Proficient',
          weakTopics: bestPassed?.improvementAreas || bestPassed?.weaknesses || latest?.improvementAreas || latest?.weaknesses || [],
          strongTopics: bestPassed?.strengths || latest?.strengths || [],
        });
      }
    } else if (!assessedByKey.has(key) && !pendingByKey.has(key)) {
      pendingByKey.set(key, {
        skillId: req.skillId,
        name,
        isAssessed: false,
        verificationStatus: req.status === 'failed' ? 'needs_retake' : 'pending_assessment',
        latestScorePercent: req.latestScorePercent ?? latest?.scorePercent ?? null,
        weakTopics: latest?.improvementAreas || latest?.weaknesses || [],
      });
    }
  }

  const activeSource = resume || profile || {};
  const expDocs = (Array.isArray(activeSource.experience) ? activeSource.experience : []).map((e) => ({
    label: [cleanSkillLabel(e?.role), cleanSkillLabel(e?.company)].filter(Boolean).join(' @ ') || 'Experience',
    text: [e?.role, e?.company, e?.summary, ...(e?.bullets || []), ...(e?.achievements || [])]
      .filter(Boolean)
      .join(' '),
  }));
  const projDocs = (Array.isArray(activeSource.projects) ? activeSource.projects : []).map((p) => ({
    label: cleanSkillLabel(p?.name) || 'Project',
    techStack: Array.isArray(p?.techStack) ? p.techStack.map(cleanSkillLabel).filter(Boolean) : [],
    text: [p?.name, p?.role, p?.description, ...(p?.techStack || []), ...(p?.bullets || [])]
      .filter(Boolean)
      .join(' '),
  }));

  const resumeSkills = getResumeSkillsList(resume);
  const profileSkills = getProfileSkillsList(profile);
  const resumeKeys = new Set(resumeSkills.map(normalizeSkillToken).filter(Boolean));
  const profileKeys = new Set(profileSkills.map(normalizeSkillToken).filter(Boolean));

  const map = new Map();
  const ensure = (rawName) => {
    const cleaned = cleanSkillLabel(rawName);
    const key = normalizeSkillToken(cleaned);
    if (!key) return null;
    if (!map.has(key)) {
      const catMatch = catalogByKey.get(key) || null;
      const assessedInfo = assessedByKey.get(key) || null;
      const pendingInfo = pendingByKey.get(key) || null;
      const displayName = assessedInfo?.name || pendingInfo?.name || catMatch?.name || cleaned;
      const supportingProjects = projDocs
        .filter(
          (p) =>
            p.techStack.some((t) => normalizeSkillToken(t) === key) ||
            textMentionsSkillToken(p.text, displayName)
        )
        .map((p) => p.label);
      const supportingExperience = expDocs
        .filter((e) => textMentionsSkillToken(e.text, displayName))
        .map((e) => e.label);

      const isAssessed = Boolean(assessedInfo);
      const isFailedAssessment = pendingInfo?.verificationStatus === 'needs_retake';
      const isPendingAssessment = Boolean(pendingInfo && !isFailedAssessment);
      const isProjectSupported = supportingProjects.length > 0;
      const isExperienceSupported = supportingExperience.length > 0;
      const onResume = resumeKeys.has(key);
      const onProfile = profileKeys.has(key);
      const isSelfReported = !isAssessed && (onResume || onProfile);

      let primaryOrigin = 'self_reported';
      if (isAssessed) primaryOrigin = 'assessed';
      else if (isExperienceSupported) primaryOrigin = 'experience_supported';
      else if (isProjectSupported) primaryOrigin = 'project_supported';
      else if (isPendingAssessment || isFailedAssessment) primaryOrigin = 'pending_assessment';

      map.set(key, {
        key,
        name: displayName,
        skillId: assessedInfo?.skillId || pendingInfo?.skillId || catMatch?.id || null,
        isAssessed,
        isPendingAssessment,
        isFailedAssessment,
        isProjectSupported,
        isExperienceSupported,
        isSelfReported,
        onResume,
        onProfile,
        bestScorePercent: assessedInfo?.bestScorePercent ?? null,
        latestScorePercent:
          assessedInfo?.latestScorePercent ?? pendingInfo?.latestScorePercent ?? null,
        proficiencyBand: assessedInfo?.proficiencyBand ?? null,
        supportingProjects,
        supportingExperience,
        primaryOrigin,
      });
    }
    return map.get(key);
  };

  for (const item of assessedByKey.values()) ensure(item.name);
  for (const item of pendingByKey.values()) ensure(item.name);
  for (const s of resumeSkills) ensure(s);
  for (const s of profileSkills) ensure(s);
  for (const p of projDocs) {
    for (const tech of p.techStack) ensure(tech);
  }
  const COMMON_EVIDENCE_SKILLS = [
    'Docker', 'Kubernetes', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis',
    'AWS', 'GCP', 'Azure', 'GraphQL', 'REST APIs', 'CI/CD', 'Linux',
    'Terraform', 'Next.js', 'FastAPI', 'Django', 'Express', 'Tailwind CSS', 'Git',
  ];
  const evidenceCandidateNames = [
    ...(Array.isArray(catalog) ? catalog.map((c) => c.name).filter(Boolean) : []),
    ...COMMON_EVIDENCE_SKILLS,
  ];
  for (const skillName of evidenceCandidateNames) {
    const hasExp = expDocs.some((e) => textMentionsSkillToken(e.text, skillName));
    const hasProj = projDocs.some((p) => textMentionsSkillToken(p.text, skillName));
    if (hasExp || hasProj) ensure(skillName);
  }
  for (const s of baseSource.classifiedSkills || []) {
    ensure(s.name);
  }

  const all = Array.from(map.values());
  return {
    all,
    byKey: map,
    assessed: all.filter((s) => s.isAssessed),
    pendingAssessment: all.filter((s) => s.isPendingAssessment || s.isFailedAssessment),
    projectSupported: all.filter((s) => s.isProjectSupported),
    experienceSupported: all.filter((s) => s.isExperienceSupported),
    selfReported: all.filter((s) => s.isSelfReported),
    suggestedForResume: all.filter(
      (s) => !s.onResume && (s.isAssessed || s.isProjectSupported || s.isExperienceSupported || s.onProfile)
    ),
  };
}
