import { createEmptyResumeV2, normalizeResumePayload, makeId } from '../resume/schemaV2.js';

export const APPLICATION_STATUS_META = [
  { id: 'saved', label: 'Saved', badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30' },
  { id: 'applied', label: 'Applied', badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30' },
  { id: 'screening', label: 'Screening', badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30' },
  { id: 'interview', label: 'Interview', badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  { id: 'offer', label: 'Offer', badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  { id: 'rejected', label: 'Rejected', badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
  { id: 'withdrawn', label: 'Withdrawn', badgeClass: 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30' },
];

export const INTERVIEW_STAGE_LABELS = {
  recruiter_screen: 'Recruiter Screen',
  phone_screen: 'Phone Screen',
  technical: 'Technical',
  system_design: 'System Design',
  behavioral: 'Behavioral',
  hiring_manager: 'Hiring Manager',
  onsite: 'Onsite / Panel',
  final: 'Final Round',
  other: 'Other',
};

export const DOC_TYPE_LABELS = {
  resume: 'Resume File',
  cover_letter: 'Cover Letter File',
  certificate: 'Certificate',
  transcript: 'Transcript',
  portfolio: 'Portfolio',
  other: 'Document',
};

function mergeArrayByKey(existing = [], incoming = [], keyFn) {
  const seen = new Set((existing || []).map(keyFn));
  const result = [...(existing || [])];
  for (const item of incoming || []) {
    const k = keyFn(item);
    if (!seen.has(k)) {
      seen.add(k);
      result.push({ ...item, id: item.id || makeId() });
    }
  }
  return result;
}

function mergeSkillGroups(existing = [], incoming = []) {
  const map = new Map();
  const buildEntries = (g) => {
    const rawEntries = Array.isArray(g?.entries) && g.entries.length > 0
      ? g.entries
      : (g?.items || []).map((name) => ({ name, level: '', yearsOfExperience: null }));
    const result = [];
    const seen = new Set();
    for (const entry of rawEntries) {
      const name = String(entry?.name || '').trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      result.push({
        name,
        level: entry?.level || '',
        yearsOfExperience: entry?.yearsOfExperience ?? null,
      });
    }
    return result;
  };

  for (const g of existing || []) {
    const cat = g.category || 'Skills';
    const entries = buildEntries(g);
    map.set(cat.toLowerCase(), {
      id: g.id || makeId(),
      category: cat,
      items: entries.map((e) => e.name),
      entries,
    });
  }
  for (const g of incoming || []) {
    const cat = g.category || 'Skills';
    const key = cat.toLowerCase();
    const target = map.get(key) || { id: g.id || makeId(), category: cat, items: [], entries: [] };
    const seen = new Set(target.items.map((x) => x.toLowerCase()));
    const incomingEntries = buildEntries(g);
    for (const entry of incomingEntries) {
      if (!seen.has(entry.name.toLowerCase())) {
        seen.add(entry.name.toLowerCase());
        target.items.push(entry.name);
        target.entries.push(entry);
      }
    }
    map.set(key, target);
  }
  return Array.from(map.values());
}

/**
 * Selectively applies saved Career Profile data into a resume payload without mutating
 * either input or altering unchosen sections.
 */
export function applyCareerProfileToResume(
  resumePayload,
  careerProfile,
  {
    sections = ['basics', 'summary', 'experience', 'education', 'projects', 'skills', 'certifications', 'achievements', 'languages'],
    mode = 'merge', // 'merge' | 'replace'
    user = null,
  } = {}
) {
  const base = normalizeResumePayload(resumePayload);
  const profile = careerProfile || {};
  const chosen = new Set(sections);
  const next = structuredClone(base);

  if (chosen.has('basics')) {
    const fullName = next.basics.fullName || user?.name || '';
    const email = next.basics.email || user?.email || '';
    if (mode === 'replace') {
      next.basics = {
        ...next.basics,
        fullName,
        email,
        headline: profile.headline || next.basics.headline,
        phone: profile.phone || next.basics.phone,
        location: profile.location || next.basics.location,
        website: profile.website || next.basics.website,
        linkedin: profile.linkedin || next.basics.linkedin,
        github: profile.github || next.basics.github,
        links: Array.isArray(profile.links) ? structuredClone(profile.links) : next.basics.links,
      };
    } else {
      next.basics = {
        ...next.basics,
        fullName,
        email,
        headline: next.basics.headline || profile.headline || '',
        phone: next.basics.phone || profile.phone || '',
        location: next.basics.location || profile.location || '',
        website: next.basics.website || profile.website || '',
        linkedin: next.basics.linkedin || profile.linkedin || '',
        github: next.basics.github || profile.github || '',
        links: mergeArrayByKey(
          next.basics.links,
          profile.links,
          (l) => `${l.label || ''}|${l.url || ''}`.toLowerCase()
        ),
      };
    }
  }

  if (chosen.has('summary') && profile.summary) {
    if (mode === 'replace' || !next.summary.content) {
      next.summary = { content: profile.summary };
    }
  }

  if (chosen.has('experience') && Array.isArray(profile.experience)) {
    const mappedExperience = profile.experience.map((e) => {
      const mergedBullets = Array.from(
        new Set([...(e.bullets || []), ...(e.achievements || [])].filter(Boolean))
      );
      return {
        ...e,
        bullets: mergedBullets,
      };
    });
    next.experience =
      mode === 'replace'
        ? structuredClone(mappedExperience)
        : mergeArrayByKey(
            next.experience,
            mappedExperience,
            (e) => `${e.role || ''}|${e.company || ''}|${e.startDate || ''}`.toLowerCase()
          );
  }

  if (chosen.has('education') && Array.isArray(profile.education)) {
    next.education =
      mode === 'replace'
        ? structuredClone(profile.education)
        : mergeArrayByKey(
            next.education,
            profile.education,
            (ed) => `${ed.degree || ''}|${ed.institution || ''}`.toLowerCase()
          );
  }

  if (chosen.has('projects') && Array.isArray(profile.projects)) {
    next.projects =
      mode === 'replace'
        ? structuredClone(profile.projects)
        : mergeArrayByKey(next.projects, profile.projects, (p) => (p.name || '').toLowerCase());
  }

  if (chosen.has('skills') && Array.isArray(profile.skills)) {
    next.skills =
      mode === 'replace'
        ? structuredClone(profile.skills)
        : mergeSkillGroups(next.skills, profile.skills);
  }

  if (chosen.has('certifications') && Array.isArray(profile.certifications)) {
    next.certifications =
      mode === 'replace'
        ? structuredClone(profile.certifications)
        : mergeArrayByKey(
            next.certifications,
            profile.certifications,
            (c) => `${c.name || ''}|${c.issuer || ''}`.toLowerCase()
          );
  }

  if (chosen.has('achievements') && Array.isArray(profile.achievements)) {
    next.achievements =
      mode === 'replace'
        ? structuredClone(profile.achievements)
        : mergeArrayByKey(next.achievements, profile.achievements, (a) => (a.title || '').toLowerCase());
  }

  if (chosen.has('languages') && Array.isArray(profile.languages)) {
    next.languages =
      mode === 'replace'
        ? structuredClone(profile.languages)
        : mergeArrayByKey(next.languages, profile.languages, (l) => (l.language || '').toLowerCase());
  }

  return normalizeResumePayload(next, next.meta?.design?.templateId || 'ats');
}

export function createResumeFromCareerProfile(careerProfile, user = null, templateId = 'ats') {
  const empty = createEmptyResumeV2(templateId);
  return applyCareerProfileToResume(empty, careerProfile, { mode: 'replace', user });
}

export function buildProfileCompletionSummary(profile = {}) {
  const p = profile && typeof profile === 'object' ? profile : {};
  const coreSections = [
    { key: 'headline', label: 'Professional Headline', done: Boolean(String(p.headline || '').trim()), hint: 'Add your role title or focus.' },
    { key: 'summary', label: 'Career Summary', done: Boolean(String(p.summary || '').trim().length >= 25), hint: 'Write a short summary (25+ characters).' },
    { key: 'contact', label: 'Contact & Links', done: Boolean(p.phone || p.location || p.linkedin || p.github || p.website), hint: 'Add phone, location, LinkedIn, GitHub, or website.' },
    { key: 'experience', label: 'Work Experience', done: Array.isArray(p.experience) && p.experience.length > 0, hint: 'Add a work or internship entry.' },
    { key: 'education', label: 'Education', done: Array.isArray(p.education) && p.education.length > 0, hint: 'Add your academic qualification.' },
    { key: 'skills', label: 'Skills', done: Array.isArray(p.skills) && p.skills.some((g) => (g.items || []).length > 0), hint: 'Add technical or non-technical skills.' },
    { key: 'projects', label: 'Projects', done: Array.isArray(p.projects) && p.projects.length > 0, hint: 'Add a project showing practical work.' },
  ];

  const optionalSections = [
    { key: 'certifications', label: 'Certifications', done: Array.isArray(p.certifications) && p.certifications.length > 0, optional: true, hint: 'Optional: add certifications or credentials.' },
    { key: 'achievementsLanguages', label: 'Achievements & Languages', done: (Array.isArray(p.achievements) && p.achievements.length > 0) || (Array.isArray(p.languages) && p.languages.length > 0), optional: true, hint: 'Optional: add achievements or languages.' },
    { key: 'preferences', label: 'Career Preferences', done: (Array.isArray(p.targetRoles) && p.targetRoles.length > 0) || (Array.isArray(p.careerInterests) && p.careerInterests.length > 0) || (Array.isArray(p.preferredLocations) && p.preferredLocations.length > 0) || (p.workMode && p.workMode !== 'unspecified'), optional: true, hint: 'Optional: add target roles, preferred locations, work mode, or interests.' },
  ];

  const sections = [...coreSections, ...optionalSections];
  const completed = coreSections.filter((s) => s.done).length;
  const completedAll = sections.filter((s) => s.done).length;
  return {
    completed,
    total: coreSections.length,
    percent: Math.round((completed / coreSections.length) * 100),
    missing: coreSections.filter((s) => !s.done).map((s) => s.label),
    completedAll,
    totalAll: sections.length,
    sections,
  };
}

export function mergeLegacyDefaultsIntoProfile(profile = {}, legacyDefaults = {}, fields = ['headline', 'summary', 'phone', 'location'], overwrite = false) {
  const next = structuredClone(profile || {});
  const chosen = new Set(fields);
  for (const field of ['headline', 'summary', 'phone', 'location']) {
    if (!chosen.has(field)) continue;
    const incoming = String(legacyDefaults?.[field] || '').trim();
    if (!incoming) continue;
    if (overwrite || !String(next[field] || '').trim()) {
      next[field] = incoming;
    }
  }
  return next;
}

export function buildFolderBreadcrumbs(folders = [], activeFolderId = null) {
  if (!activeFolderId) return [];
  const byId = new Map((folders || []).map((f) => [f.id, f]));
  const chain = [];
  const visited = new Set();
  let cursor = byId.get(activeFolderId);
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    chain.unshift(cursor);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : null;
  }
  return chain;
}

export function collectDescendantFolderIds(folders = [], rootFolderId = null) {
  if (!rootFolderId) return new Set();
  const ids = new Set([rootFolderId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of folders || []) {
      if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
        ids.add(f.id);
        changed = true;
      }
    }
  }
  return ids;
}

export function filterAndSortUnifiedDocuments(
  items = [],
  {
    search = '',
    typeFilter = 'all', // 'all' | 'resume' | 'cover_letter' | 'career_document'
    folderId = null,
    includeSubfolders = false,
    folders = [],
    favoritesOnly = false,
    tagFilter = '',
    sortBy = 'updated', // 'updated' | 'title' | 'type' | 'favorites'
  } = {}
) {
  const q = search.trim().toLowerCase();
  const tagLower = tagFilter.trim().toLowerCase();
  const allowedFolders = folderId
    ? includeSubfolders
      ? collectDescendantFolderIds(folders, folderId)
      : new Set([folderId])
    : null;

  const filtered = (items || []).filter((item) => {
    if (typeFilter !== 'all' && item.kind !== typeFilter) return false;
    if (favoritesOnly && !item.isFavorite) return false;
    if (allowedFolders && !allowedFolders.has(item.folderId)) return false;
    if (tagLower) {
      const hasTag = (item.tags || []).some((t) => t.toLowerCase() === tagLower);
      if (!hasTag) return false;
    }
    if (!q) return true;
    return (
      (item.title || '').toLowerCase().includes(q) ||
      (item.subtitle || '').toLowerCase().includes(q) ||
      (item.fileName || '').toLowerCase().includes(q) ||
      (item.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'favorites') {
      if (Boolean(a.isFavorite) !== Boolean(b.isFavorite)) return a.isFavorite ? -1 : 1;
    }
    if (sortBy === 'title') {
      return (a.title || '').localeCompare(b.title || '');
    }
    if (sortBy === 'type') {
      const cmp = (a.kind || '').localeCompare(b.kind || '');
      if (cmp !== 0) return cmp;
    }
    return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
  });
}

export function getDueReminders(interviews = [], applications = [], nowMs = Date.now()) {
  const reminders = [];

  for (const iv of interviews || []) {
    if (iv.status !== 'scheduled' && iv.status !== 'rescheduled') continue;
    const schedMs = new Date(iv.scheduledAt).getTime();
    if (!Number.isFinite(schedMs)) continue;
    const diffMs = schedMs - nowMs;
    if (diffMs >= -30 * 60 * 1000 && diffMs <= 48 * 3600 * 1000) {
      reminders.push({
        id: `iv-${iv.id}`,
        kind: 'interview',
        title: `Interview: ${iv.company} — ${iv.position}`,
        subtitle: `${INTERVIEW_STAGE_LABELS[iv.stage] || iv.stage} at ${new Date(iv.scheduledAt).toLocaleString()}`,
        at: iv.scheduledAt,
        urgent: diffMs <= (iv.reminderMinutesBefore || 60) * 60 * 1000,
        link: '/career/interviews',
      });
    }
  }

  for (const app of applications || []) {
    if (['rejected', 'withdrawn', 'offer'].includes(app.status)) continue;
    if (app.followUpAt) {
      const fuMs = new Date(app.followUpAt).getTime();
      if (Number.isFinite(fuMs) && fuMs <= nowMs + 48 * 3600 * 1000) {
        reminders.push({
          id: `fu-${app.id}`,
          kind: 'follow_up',
          title: `Follow-up: ${app.company} (${app.position})`,
          subtitle: fuMs < nowMs ? 'Follow-up overdue' : `Due ${new Date(app.followUpAt).toLocaleDateString()}`,
          at: app.followUpAt,
          urgent: fuMs <= nowMs,
          link: '/career/jobs',
        });
      }
    }
    if (app.deadlineAt && app.status === 'saved') {
      const dlMs = new Date(app.deadlineAt).getTime();
      if (Number.isFinite(dlMs) && dlMs >= nowMs - 24 * 3600 * 1000 && dlMs <= nowMs + 72 * 3600 * 1000) {
        reminders.push({
          id: `dl-${app.id}`,
          kind: 'deadline',
          title: `Deadline: ${app.company} (${app.position})`,
          subtitle: `Apply by ${new Date(app.deadlineAt).toLocaleDateString()}`,
          at: app.deadlineAt,
          urgent: dlMs <= nowMs + 24 * 3600 * 1000,
          link: '/career/jobs',
        });
      }
    }
  }

  return reminders.sort((a, b) => new Date(a.at) - new Date(b.at));
}

function toIcsTimestamp(dateLike) {
  const d = new Date(dateLike);
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(str = '') {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildInterviewIcs(interview) {
  const start = new Date(interview.scheduledAt);
  const durationMin = Number(interview.durationMinutes) || 45;
  const end = new Date(start.getTime() + durationMin * 60 * 1000);
  const stageLabel = INTERVIEW_STAGE_LABELS[interview.stage] || interview.stage || 'Interview';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Resume PRO//Career Workspace//EN',
    'BEGIN:VEVENT',
    `UID:${interview.id || Date.now()}@resumepro.local`,
    `DTSTAMP:${toIcsTimestamp(new Date())}`,
    `DTSTART:${toIcsTimestamp(start)}`,
    `DTEND:${toIcsTimestamp(end)}`,
    `SUMMARY:${escapeIcsText(`${stageLabel}: ${interview.position} at ${interview.company}`)}`,
    `DESCRIPTION:${escapeIcsText(
      [
        interview.interviewerName ? `Interviewer: ${interview.interviewerName}` : '',
        interview.notes ? `Notes: ${interview.notes}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    )}`,
    `LOCATION:${escapeIcsText(interview.locationOrLink || '')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

export const PREVIEWABLE_DOCUMENT_MIME_TYPES = Object.freeze([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'text/markdown',
]);

const PREVIEWABLE_EXT_MIME_MAP = Object.freeze({
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
});

export function getPreviewKind(mimeType = '', fileName = '') {
  const cleanMime = String(mimeType || '').split(';')[0].trim().toLowerCase();
  if (cleanMime === 'image/jpg') return 'image';
  if (cleanMime) {
    if (cleanMime === 'application/pdf') return 'pdf';
    if (cleanMime === 'image/jpeg' || cleanMime === 'image/png' || cleanMime === 'image/webp') return 'image';
    if (cleanMime === 'text/plain' || cleanMime === 'text/markdown') return 'text';
    if (cleanMime !== 'application/octet-stream') return null;
  }

  const ext = String(fileName || '').split('.').pop()?.trim().toLowerCase() || '';
  const inferredMime = PREVIEWABLE_EXT_MIME_MAP[ext];
  if (!inferredMime) return null;
  if (inferredMime === 'application/pdf') return 'pdf';
  if (inferredMime.startsWith('image/')) return 'image';
  return 'text';
}

export function isPreviewableDocument(mimeType = '', fileName = '') {
  return getPreviewKind(mimeType, fileName) !== null;
}
