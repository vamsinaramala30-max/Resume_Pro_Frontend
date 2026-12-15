/**
 * Collects and deduplicates saved skills from Career Profile and saved Resumes.
 * Never fabricates scores, gaps, or verification status.
 */
export function collectSavedSkills({ profile = null, resumes = [] } = {}) {
  const categoryMap = new Map()
  const uniqueNames = new Set()
  const profileSkills = new Set()
  const resumeSkills = new Set()

  const addSkill = (rawCategory, rawSkill, sourceType, sourceLabel, meta = null) => {
    const skillName = String(rawSkill || '').trim()
    if (!skillName) return
    const categoryName = String(rawCategory || 'General').trim() || 'General'
    const catKey = categoryName.toLowerCase()
    const skillKey = skillName.toLowerCase()

    uniqueNames.add(skillKey)
    if (sourceType === 'profile') profileSkills.add(skillKey)
    if (sourceType === 'resume') resumeSkills.add(skillKey)

    if (!categoryMap.has(catKey)) {
      categoryMap.set(catKey, {
        category: categoryName,
        items: new Map(),
      })
    }

    const bucket = categoryMap.get(catKey).items
    if (!bucket.has(skillKey)) {
      bucket.set(skillKey, {
        name: skillName,
        category: categoryName,
        level: meta?.level || '',
        yearsOfExperience: meta?.yearsOfExperience ?? null,
        inProfile: sourceType === 'profile',
        resumeTitles: sourceType === 'resume' && sourceLabel ? [sourceLabel] : [],
      })
    } else {
      const existing = bucket.get(skillKey)
      if (sourceType === 'profile') {
        existing.inProfile = true
        if (meta?.level && !existing.level) existing.level = meta.level
        if (meta?.yearsOfExperience !== null && meta?.yearsOfExperience !== undefined && existing.yearsOfExperience === null) {
          existing.yearsOfExperience = meta.yearsOfExperience
        }
      }
      if (sourceType === 'resume' && sourceLabel && !existing.resumeTitles.includes(sourceLabel)) {
        existing.resumeTitles.push(sourceLabel)
      }
    }
  }

  for (const group of profile?.skills || []) {
    const entryMap = new Map(
      (group?.entries || []).map((e) => [String(e?.name || '').trim().toLowerCase(), e]),
    )
    for (const item of group?.items || []) {
      const meta = entryMap.get(String(item || '').trim().toLowerCase()) || null
      addSkill(group?.category || 'General', item, 'profile', 'Career Profile', meta)
    }
  }

  for (const resume of resumes || []) {
    const resumeTitle = resume?.title || 'Untitled Resume'
    const groups = resume?.payload?.skills || []
    for (const group of groups) {
      for (const item of group?.items || []) {
        addSkill(group?.category || 'General', item, 'resume', resumeTitle)
      }
    }
  }

  const groups = Array.from(categoryMap.values()).map((entry) => ({
    category: entry.category,
    items: Array.from(entry.items.values()),
  }))

  const targetRoles = Array.isArray(profile?.targetRoles)
    ? profile.targetRoles.map((r) => String(r || '').trim()).filter(Boolean)
    : []

  const careerInterests = Array.isArray(profile?.careerInterests)
    ? profile.careerInterests.map((r) => String(r || '').trim()).filter(Boolean)
    : []

  return {
    groups,
    targetRoles,
    careerInterests,
    totalUniqueSkills: uniqueNames.size,
    profileSkillCount: profileSkills.size,
    resumeSkillCount: resumeSkills.size,
    categoryCount: groups.length,
  }
}

export function filterSkillGroups(groups = [], { category = 'all', query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase()
  const catFilter = String(category || 'all').toLowerCase()

  return (groups || [])
    .filter((group) => catFilter === 'all' || group.category.toLowerCase() === catFilter)
    .map((group) => ({
      ...group,
      items: (group.items || []).filter((item) => {
        if (!q) return true
        return (
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        )
      }),
    }))
    .filter((group) => group.items.length > 0)
}
