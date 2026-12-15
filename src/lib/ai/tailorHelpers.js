import { makeId, newSkillGroup, normalizeResumePayload, syncSkillGroupEntries } from '../resume/schemaV2.js';

export function splitBulletLines(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean);
}

/**
 * Applies ONLY user-approved tailoring changes to a Schema v2 resume payload.
 * Untouched sections and items are preserved identically.
 */
export function applyApprovedTailoringChanges(resumeData, suggestedChanges = [], approvedIds = []) {
  const approvedSet = new Set(approvedIds || []);
  const base = normalizeResumePayload(resumeData);
  if (approvedSet.size === 0) return base;

  const next = {
    ...base,
    summary: { ...base.summary },
    experience: base.experience.map((e) => ({ ...e, bullets: [...(e.bullets || [])] })),
    projects: base.projects.map((p) => ({ ...p, bullets: [...(p.bullets || [])], techStack: [...(p.techStack || [])] })),
    skills: base.skills.map((g) => ({
      ...g,
      items: [...(g.items || [])],
      ...(Array.isArray(g.entries) ? { entries: g.entries.map((e) => ({ ...e })) } : {}),
    })),
  };

  for (const change of suggestedChanges) {
    if (!change || !approvedSet.has(change.id)) continue;

    if (change.targetSection === 'summary') {
      next.summary = { content: String(change.suggestedText || '').trim() };
    } else if (change.targetSection === 'experience' && Number.isInteger(change.targetIndex)) {
      const idx = change.targetIndex;
      if (idx >= 0 && idx < next.experience.length) {
        const bullets = splitBulletLines(change.suggestedText);
        next.experience[idx] = {
          ...next.experience[idx],
          bullets: bullets.length > 0 ? bullets : [String(change.suggestedText || '').trim()],
        };
      }
    } else if (change.targetSection === 'projects' && Number.isInteger(change.targetIndex)) {
      const idx = change.targetIndex;
      if (idx >= 0 && idx < next.projects.length) {
        const bullets = splitBulletLines(change.suggestedText);
        if (bullets.length > 1) {
          next.projects[idx] = { ...next.projects[idx], bullets };
        } else {
          next.projects[idx] = { ...next.projects[idx], description: String(change.suggestedText || '').trim() };
        }
      }
    } else if (change.targetSection === 'skills') {
      const incoming = Array.isArray(change.suggestedItems) && change.suggestedItems.length > 0
        ? change.suggestedItems
        : String(change.suggestedText || '')
            .split(/,|\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);

      if (incoming.length > 0) {
        const existingLower = new Set(
          next.skills.flatMap((g) => (g.items || []).map((i) => i.toLowerCase()))
        );
        const toAdd = incoming.filter((item) => item && !existingLower.has(item.toLowerCase()));
        if (toAdd.length > 0) {
          if (next.skills.length === 0) {
            next.skills.push(syncSkillGroupEntries(newSkillGroup('Technical Skills'), toAdd));
          } else {
            next.skills[0] = syncSkillGroupEntries(next.skills[0], [
              ...(next.skills[0].items || []),
              ...toAdd,
            ]);
          }
        }
      }
    }
  }

  return normalizeResumePayload(next);
}

/**
 * Merges user-approved skill suggestions by category without removing existing skills.
 */
export function applyApprovedSkillSuggestions(resumeData, approvedByCategory = {}) {
  const base = normalizeResumePayload(resumeData);
  const nextSkills = base.skills.map((g) => ({
    ...g,
    items: [...(g.items || [])],
    ...(Array.isArray(g.entries) ? { entries: g.entries.map((e) => ({ ...e })) } : {}),
  }));
  const existingLower = new Set(
    nextSkills.flatMap((g) => g.items.map((i) => i.toLowerCase()))
  );

  for (const [category, names] of Object.entries(approvedByCategory || {})) {
    const cleanNames = (Array.isArray(names) ? names : [])
      .map((n) => String(n || '').trim())
      .filter((n) => n && !existingLower.has(n.toLowerCase()));

    if (cleanNames.length === 0) continue;
    cleanNames.forEach((n) => existingLower.add(n.toLowerCase()));

    const targetIdx = nextSkills.findIndex(
      (g) => g.category.toLowerCase() === String(category).trim().toLowerCase()
    );
    if (targetIdx !== -1) {
      nextSkills[targetIdx] = syncSkillGroupEntries(nextSkills[targetIdx], [
        ...(nextSkills[targetIdx].items || []),
        ...cleanNames,
      ]);
    } else {
      nextSkills.push({
        id: makeId(),
        category: String(category).trim() || 'Additional Skills',
        items: cleanNames,
        entries: [],
      });
    }
  }

  return {
    ...base,
    skills: nextSkills,
  };
}

/**
 * Windows chat history for API calls: excludes welcome/error UI notices and caps at maxMessages.
 */
export function buildChatPayloadMessages(messages = [], nextUserText = '', maxMessages = 20) {
  const history = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && m.id !== 'welcome' && !m.isError && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.text.trim().slice(0, 4000),
    }));

  if (nextUserText && String(nextUserText).trim()) {
    history.push({ role: 'user', content: String(nextUserText).trim().slice(0, 4000) });
  }

  return history.slice(-maxMessages);
}

/**
 * Builds a compact, safe AI context payload from Schema v2 resume + user profile.
 */
export function buildAiProfileContext(resumeData, user) {
  const normalized = normalizeResumePayload(resumeData || {});
  return {
    basics: {
      fullName: normalized.basics.fullName,
      headline: normalized.basics.headline || user?.profession || '',
      location: normalized.basics.location || user?.location || '',
    },
    summary: normalized.summary,
    experience: (normalized.experience || []).slice(0, 6),
    projects: (normalized.projects || []).slice(0, 5),
    education: (normalized.education || []).slice(0, 3),
    skills: normalized.skills || [],
    certifications: normalized.certifications || [],
    meta: {
      targetRole: normalized.meta?.targetRole || '',
    },
    profession: normalized.basics.headline || user?.profession || '',
    location: normalized.basics.location || user?.location || '',
  };
}
