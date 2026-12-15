import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyCareerProfileToResume,
  createResumeFromCareerProfile,
  buildProfileCompletionSummary,
  mergeLegacyDefaultsIntoProfile,
} from '../src/lib/career/careerHelpers.js'
import { collectSavedSkills } from '../src/lib/skills/skillsHelpers.js'

test('buildProfileCompletionSummary reports accurate section completion without fake scores', () => {
  const empty = buildProfileCompletionSummary({})
  assert.equal(empty.completed, 0)
  assert.equal(empty.total, 7)
  assert.equal(empty.missing.length, 7)

  const partial = buildProfileCompletionSummary({
    headline: 'Backend Developer',
    summary: 'Built reliable Node.js APIs and automated tests across services.',
    location: 'Bengaluru',
    experience: [{ role: 'Engineer', company: 'Acme' }],
    careerInterests: ['Distributed Systems'],
  })
  assert.equal(partial.completed, 4)
  assert.equal(partial.total, 7)
  assert.ok(partial.missing.includes('Education'))
  assert.ok(partial.missing.includes('Skills'))
  assert.ok(partial.missing.includes('Projects'))
  assert.equal(partial.sections.find((s) => s.key === 'preferences')?.done, true)
})

test('mergeLegacyDefaultsIntoProfile fills only empty fields unless overwrite is explicitly true', () => {
  const existing = {
    headline: 'Staff Engineer',
    summary: '',
    phone: '',
    location: 'Pune',
  }
  const legacy = {
    headline: 'Old Title',
    summary: 'Legacy bio from account',
    phone: '+91 90000 00000',
    location: 'Old City',
  }

  const safeMerged = mergeLegacyDefaultsIntoProfile(existing, legacy, ['headline', 'summary', 'phone', 'location'], false)
  assert.equal(safeMerged.headline, 'Staff Engineer')
  assert.equal(safeMerged.location, 'Pune')
  assert.equal(safeMerged.summary, 'Legacy bio from account')
  assert.equal(safeMerged.phone, '+91 90000 00000')
})

test('createResumeFromCareerProfile and applyCareerProfileToResume keep profile and resume snapshots independent', () => {
  const careerProfile = {
    headline: 'Full-Stack Engineer',
    summary: 'Built accessible React and Node.js web apps.',
    phone: '+91 99999 00000',
    location: 'Hyderabad',
    experience: [
      {
        id: 'exp-1',
        role: 'Software Engineer',
        company: 'Northstar',
        startDate: '2022',
        bullets: ['Built React UI library'],
        achievements: ['Cut bundle size by 25%'],
      },
    ],
    education: [{ id: 'ed-1', degree: 'B.Tech', institution: 'JNTU', endDate: '2021' }],
    projects: [{ id: 'p-1', name: 'ResumePro', techStack: ['React', 'Node.js'], description: 'Resume platform' }],
    skills: [{ id: 's-1', category: 'Technical', items: ['React', 'Node.js'], entries: [{ name: 'React', level: 'expert', yearsOfExperience: 4 }] }],
  }

  const snapshot = createResumeFromCareerProfile(careerProfile, { name: 'Karthik', email: 'k@example.com' })
  assert.equal(snapshot.basics.fullName, 'Karthik')
  assert.equal(snapshot.basics.headline, 'Full-Stack Engineer')
  assert.deepEqual(snapshot.experience[0].bullets, ['Built React UI library', 'Cut bundle size by 25%'])

  // Mutating the resume snapshot does not mutate the Career Profile
  snapshot.basics.headline = 'Tailored ML Engineer'
  snapshot.experience[0].role = 'ML Engineer'
  assert.equal(careerProfile.headline, 'Full-Stack Engineer')
  assert.equal(careerProfile.experience[0].role, 'Software Engineer')

  // Selective apply only touches chosen sections
  const selective = applyCareerProfileToResume(snapshot, careerProfile, { sections: ['education'], mode: 'replace' })
  assert.equal(selective.basics.headline, 'Tailored ML Engineer')
  assert.equal(selective.education.length, 1)
})

test('collectSavedSkills preserves optional skill level, yearsOfExperience, and careerInterests', () => {
  const result = collectSavedSkills({
    profile: {
      targetRoles: ['Backend Engineer'],
      careerInterests: ['Developer Infrastructure'],
      skills: [
        {
          category: 'Technical',
          items: ['Go', 'PostgreSQL'],
          entries: [
            { name: 'Go', level: 'advanced', yearsOfExperience: 3 },
            { name: 'PostgreSQL', level: 'expert', yearsOfExperience: 5 },
          ],
        },
      ],
    },
    resumes: [],
  })

  assert.deepEqual(result.careerInterests, ['Developer Infrastructure'])
  const goItem = result.groups[0].items.find((i) => i.name === 'Go')
  assert.equal(goItem.level, 'advanced')
  assert.equal(goItem.yearsOfExperience, 3)
})

test('applyCareerProfileToResume preserves skill entries in merge mode and isolates multiple tailored resumes', () => {
  const careerProfile = {
    headline: 'Platform Engineer',
    skills: [
      {
        category: 'Technical Skills',
        items: ['Kubernetes', 'Go'],
        entries: [
          { name: 'Kubernetes', level: 'expert', yearsOfExperience: 5 },
          { name: 'Go', level: 'advanced', yearsOfExperience: 4 },
        ],
      },
    ],
  }

  const resumeA = createResumeFromCareerProfile(careerProfile, { name: 'Asha', email: 'a@example.com' })
  const resumeB = applyCareerProfileToResume(
    {
      schemaVersion: 2,
      basics: { fullName: 'Asha', headline: 'Backend SRE' },
      skills: [
        {
          id: 'technical',
          category: 'Technical Skills',
          items: ['PostgreSQL'],
          entries: [{ name: 'PostgreSQL', level: 'advanced', yearsOfExperience: 4 }],
        },
      ],
    },
    careerProfile,
    { sections: ['skills'], mode: 'merge' },
  )

  // Resume B keeps PostgreSQL and inherits Kubernetes + Go entries without touching headline or Resume A
  assert.equal(resumeB.basics.headline, 'Backend SRE')
  assert.deepEqual(resumeB.skills[0].items, ['PostgreSQL', 'Kubernetes', 'Go'])
  assert.equal(resumeB.skills[0].entries.find((e) => e.name === 'Kubernetes')?.level, 'expert')

  resumeA.skills[0].items.push('Terraform')
  assert.equal(careerProfile.skills[0].items.includes('Terraform'), false)
  assert.equal(resumeB.skills[0].items.includes('Terraform'), false)
})
