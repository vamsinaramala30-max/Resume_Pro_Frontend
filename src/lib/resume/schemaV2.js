import { splitLinesToBullets, splitSkillString } from '../formatters.js';

export function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function unescapeLegacyEntities(value) {
  if (typeof value !== 'string') return value;
  return value
    .replaceAll('&#x2F;', '/')
    .replaceAll('&#x27;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

function cleanText(value, maxLen = 5000) {
  if (value === null || value === undefined) return '';
  return unescapeLegacyEntities(String(value)).trim().slice(0, maxLen);
}

function splitBullets(value) {
  if (Array.isArray(value)) {
    return value.map((v) => cleanText(v, 500)).filter(Boolean);
  }
  const s = cleanText(value, 6000);
  if (!s) return [];
  return s
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean);
}

export const DEFAULT_SECTION_ORDER = [
  'summary',
  'experience',
  'projects',
  'education',
  'skills',
  'certifications',
  'achievements',
  'languages',
];

export function newExperienceItem() {
  return {
    id: makeId(),
    role: '',
    company: '',
    location: '',
    employmentType: '',
    startDate: '',
    endDate: '',
    current: false,
    summary: '',
    bullets: [''],
    achievements: [],
  };
}

export function newEducationItem() {
  return {
    id: makeId(),
    degree: '',
    fieldOfStudy: '',
    institution: '',
    location: '',
    startDate: '',
    endDate: '',
    gradeType: '',
    gradeValue: '',
    coursework: '',
    highlights: [],
  };
}

export function newProjectItem() {
  return {
    id: makeId(),
    name: '',
    role: '',
    url: '',
    repoUrl: '',
    startDate: '',
    endDate: '',
    techStack: [],
    description: '',
    bullets: [],
  };
}

export function newCertificationItem() {
  return {
    id: makeId(),
    name: '',
    issuer: '',
    issueDate: '',
    expiryDate: '',
    credentialId: '',
    credentialUrl: '',
  };
}

export function newSkillGroup(category = 'Skills', id = makeId()) {
  return {
    id,
    category,
    items: [],
    entries: [],
  };
}

export function syncSkillGroupEntries(group = {}, nextItems = []) {
  const cleanItems = Array.isArray(nextItems) ? nextItems : [];
  const existingEntries = Array.isArray(group?.entries) ? group.entries : [];
  if (existingEntries.length === 0) {
    return {
      ...group,
      items: cleanItems,
      ...(Array.isArray(group?.entries) ? { entries: [] } : {}),
    };
  }
  const byKey = new Map(
    existingEntries
      .filter((e) => e?.name)
      .map((e) => [String(e.name).trim().toLowerCase(), e])
  );
  const syncedEntries = [];
  const seen = new Set();
  for (const rawName of cleanItems) {
    const name = String(rawName || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const prev = byKey.get(key);
    syncedEntries.push(
      prev
        ? { ...prev, name }
        : { name, level: '', yearsOfExperience: null }
    );
  }
  return {
    ...group,
    items: cleanItems,
    entries: syncedEntries,
  };
}

export function newAchievementItem() {
  return {
    id: makeId(),
    title: '',
    issuer: '',
    date: '',
    description: '',
  };
}

export function newLanguageItem() {
  return {
    id: makeId(),
    language: '',
    proficiency: '',
  };
}

export function newCustomSection(title = 'Additional Information') {
  return {
    id: makeId(),
    title,
    layout: 'entries',
    items: [
      {
        id: makeId(),
        title: '',
        subtitle: '',
        date: '',
        description: '',
        bullets: [],
      },
    ],
  };
}

export function createEmptyResumeV2(templateId = 'ats') {
  return {
    schemaVersion: 2,
    basics: {
      fullName: '',
      headline: '',
      email: '',
      phone: '',
      location: '',
      website: '',
      linkedin: '',
      github: '',
      links: [],
      photoUrl: '',
      showPhoto: false,
    },
    summary: {
      content: '',
    },
    experience: [],
    education: [],
    projects: [],
    skills: [
      newSkillGroup('Technical Skills', 'technical'),
      newSkillGroup('Tools & Platforms', 'tools'),
      newSkillGroup('Soft Skills', 'soft'),
    ],
    certifications: [],
    achievements: [],
    languages: [],
    customSections: [],
    meta: {
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      hiddenSections: [],
      design: {
        templateId,
        accentColor: '#c5a059',
        fontFamily: 'inter',
        fontSizePt: 10.5,
        lineHeight: 1.45,
        pageSize: 'A4',
        density: 'normal',
      },
      targetRole: '',
      targetJobDescription: '',
    },
  };
}

function mapTemplateAlias(rawId) {
  const id = cleanText(rawId, 60).toLowerCase();
  if (!id) return 'ats';
  if (id === 'classic') return 'corporate';
  return id;
}

export function normalizeResumePayload(raw, fallbackTemplateId = 'ats') {
  const base = createEmptyResumeV2(mapTemplateAlias(fallbackTemplateId));
  if (!raw || typeof raw !== 'object') return base;

  if (raw.schemaVersion === 2 && raw.basics) {
    return {
      ...base,
      ...raw,
      schemaVersion: 2,
      basics: {
        ...base.basics,
        ...raw.basics,
        fullName: cleanText(raw.basics.fullName, 150),
        headline: cleanText(raw.basics.headline, 180),
        email: cleanText(raw.basics.email, 180),
        phone: cleanText(raw.basics.phone, 50),
        location: cleanText(raw.basics.location, 140),
        website: cleanText(raw.basics.website, 500),
        linkedin: cleanText(raw.basics.linkedin, 500),
        github: cleanText(raw.basics.github, 500),
        links: Array.isArray(raw.basics.links) ? raw.basics.links : [],
      },
      summary: {
        content: cleanText(raw.summary?.content, 3000),
      },
      experience: Array.isArray(raw.experience) ? raw.experience : [],
      education: Array.isArray(raw.education) ? raw.education : [],
      projects: Array.isArray(raw.projects) ? raw.projects : [],
      skills:
        Array.isArray(raw.skills) && raw.skills.length > 0
          ? raw.skills.map((g) => {
              if (g && !Array.isArray(g.items) && Array.isArray(g.entries)) {
                return {
                  ...g,
                  items: g.entries.map((e) => cleanText(e?.name, 100)).filter(Boolean),
                };
              }
              return g;
            })
          : base.skills,
      certifications: Array.isArray(raw.certifications) ? raw.certifications : [],
      achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
      languages: Array.isArray(raw.languages) ? raw.languages : [],
      customSections: Array.isArray(raw.customSections) ? raw.customSections : [],
      meta: {
        ...base.meta,
        ...(raw.meta || {}),
        sectionOrder:
          Array.isArray(raw.meta?.sectionOrder) && raw.meta.sectionOrder.length > 0
            ? raw.meta.sectionOrder
            : base.meta.sectionOrder,
        hiddenSections: Array.isArray(raw.meta?.hiddenSections) ? raw.meta.hiddenSections : [],
        design: {
          ...base.meta.design,
          ...(raw.meta?.design || {}),
          templateId: mapTemplateAlias(raw.meta?.design?.templateId || fallbackTemplateId),
        },
      },
    };
  }

  // Legacy v1 flat payload migration
  const experience = [];
  const expRole = cleanText(raw.experienceRole, 150);
  const expCompany = cleanText(raw.experienceCompany, 150);
  const expDuration = cleanText(raw.experienceDuration, 80);
  const expDetails = cleanText(raw.experienceWorkDetails, 4000);
  if (expRole || expCompany || expDuration || expDetails) {
    experience.push({
      id: makeId(),
      role: expRole,
      company: expCompany,
      location: '',
      employmentType: '',
      startDate: expDuration,
      endDate: '',
      current: false,
      summary: '',
      bullets: splitBullets(expDetails),
      achievements: [],
    });
  }

  const education = [];
  const deg = cleanText(raw.educationDegree, 150);
  const col = cleanText(raw.educationCollege, 180);
  const yearCgpa = cleanText(raw.educationYearCgpa, 80);
  if (deg || col || yearCgpa) {
    education.push({
      id: makeId(),
      degree: deg,
      fieldOfStudy: '',
      institution: col,
      location: '',
      startDate: '',
      endDate: yearCgpa,
      gradeType: '',
      gradeValue: '',
      coursework: '',
      highlights: [],
    });
  }
  const inter = cleanText(raw.educationIntermediate, 200);
  if (inter) {
    education.push({
      id: makeId(),
      degree: 'Intermediate (Class XII)',
      fieldOfStudy: '',
      institution: inter,
      location: '',
      startDate: '',
      endDate: '',
      gradeType: '',
      gradeValue: '',
      coursework: '',
      highlights: [],
    });
  }
  const ssc = cleanText(raw.educationSSC, 200);
  if (ssc) {
    education.push({
      id: makeId(),
      degree: 'Secondary School (SSC / Class X)',
      fieldOfStudy: '',
      institution: ssc,
      location: '',
      startDate: '',
      endDate: '',
      gradeType: '',
      gradeValue: '',
      coursework: '',
      highlights: [],
    });
  }

  const rawProjects =
    Array.isArray(raw.projects) && raw.projects.length > 0
      ? raw.projects
      : [raw.projects1, raw.projects2, raw.projects3];
  const projects = rawProjects
    .map((p, idx) => {
      if (p && typeof p === 'object') {
        return {
          ...newProjectItem(),
          ...p,
          name: cleanText(p.name, 150) || `Project ${idx + 1}`,
          description: cleanText(p.description, 2000),
          bullets: splitBullets(p.bullets),
        };
      }
      const text = cleanText(p, 2000);
      if (!text) return null;
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const firstLine = lines[0] || `Project ${idx + 1}`;
      const hasHeader = lines.length > 1 && firstLine.length <= 90;
      return {
        ...newProjectItem(),
        name: hasHeader ? firstLine : `Project ${idx + 1}`,
        description: hasHeader ? lines.slice(1).join('\n') : text,
        bullets: hasHeader ? lines.slice(1) : [],
      };
    })
    .filter(Boolean);

  const skills = [
    { id: 'technical', category: 'Technical Skills', items: splitSkillString(cleanText(raw.skillsTechnical)), entries: [] },
    { id: 'tools', category: 'Tools & Platforms', items: splitSkillString(cleanText(raw.skillsTools)), entries: [] },
    { id: 'soft', category: 'Soft Skills', items: splitSkillString(cleanText(raw.skillsSoft)), entries: [] },
  ];

  const certifications = splitLinesToBullets(cleanText(raw.personalCertifications)).map((name) => ({
    ...newCertificationItem(),
    name,
  }));

  const achievements = splitLinesToBullets(cleanText(raw.personalAchievements)).map((title) => ({
    ...newAchievementItem(),
    title,
  }));

  const languages = splitLinesToBullets(cleanText(raw.personalLanguages)).map((language) => ({
    ...newLanguageItem(),
    language,
  }));

  const customSections = [];
  const hobbies = cleanText(raw.personalHobbies, 500);
  const dob = cleanText(raw.personalDOB, 80);
  if (hobbies || dob) {
    const items = [];
    if (hobbies) {
      items.push({ id: makeId(), title: 'Interests & Hobbies', subtitle: '', date: '', description: hobbies, bullets: [] });
    }
    if (dob) {
      items.push({ id: makeId(), title: 'Date of Birth', subtitle: '', date: '', description: dob, bullets: [] });
    }
    customSections.push({ id: makeId(), title: 'Personal Details', layout: 'list', items });
  }

  const photo = typeof raw.profileImageDataUrl === 'string' ? raw.profileImageDataUrl.trim() : '';

  return {
    ...base,
    basics: {
      ...base.basics,
      fullName: cleanText(raw.fullName, 150),
      email: cleanText(raw.email, 180),
      phone: cleanText(raw.phone, 50),
      website: cleanText(raw.portfolio, 500),
      linkedin: cleanText(raw.linkedIn, 500),
      photoUrl: photo,
      showPhoto: Boolean(photo),
    },
    summary: {
      content: cleanText(raw.careerObjective, 3000),
    },
    experience,
    education,
    projects,
    skills,
    certifications,
    achievements,
    languages,
    customSections,
    meta: {
      ...base.meta,
      design: {
        ...base.meta.design,
        templateId: mapTemplateAlias(raw.templateId || fallbackTemplateId),
      },
    },
  };
}
