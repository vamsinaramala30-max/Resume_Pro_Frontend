import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyCareerProfileToResume,
  createResumeFromCareerProfile,
  buildFolderBreadcrumbs,
  collectDescendantFolderIds,
  filterAndSortUnifiedDocuments,
  getDueReminders,
  buildInterviewIcs,
} from '../src/lib/career/careerHelpers.js';
import { SAMPLE_RESUME_DATA } from '../src/lib/templateSamples.js';

const SAMPLE_CAREER_PROFILE = {
  headline: 'Staff Backend Engineer',
  summary: 'Backend systems engineer with 7 years of production experience.',
  phone: '+91 90000 11111',
  location: 'Bengaluru, India',
  linkedin: 'https://linkedin.com/in/example',
  github: 'https://github.com/example',
  website: 'https://example.dev',
  links: [{ id: 'lnk-1', label: 'Blog', url: 'https://blog.example.dev' }],
  experience: [
    {
      id: 'exp-new',
      role: 'Staff Backend Engineer',
      company: 'NovaScale',
      startDate: '2024-01',
      current: true,
      bullets: ['Scaled event ingestion to 120k events/sec.'],
    },
  ],
  education: [
    {
      id: 'edu-1',
      degree: 'B.Tech',
      fieldOfStudy: 'Computer Science',
      institution: 'NIT Surathkal',
      endDate: '2019',
    },
  ],
  projects: [
    {
      id: 'proj-new',
      name: 'StreamRouter',
      techStack: ['Go', 'Kafka'],
      description: 'Low-latency Kafka router.',
      bullets: [],
    },
  ],
  skills: [
    { id: 'sk-1', category: 'Backend', items: ['Node.js', 'Go', 'Kafka', 'PostgreSQL'] },
  ],
  certifications: [{ id: 'c1', name: 'AWS Solutions Architect', issuer: 'AWS' }],
  achievements: [],
  languages: [{ id: 'l1', language: 'English', proficiency: 'Native' }],
};

test('applyCareerProfileToResume merges selected profile sections without mutating Career Profile or unchosen sections', () => {
  const profileSnapshot = JSON.stringify(SAMPLE_CAREER_PROFILE);
  const originalProjectsCount = SAMPLE_RESUME_DATA.projects.length;

  // Merge ONLY experience and skills; leave summary and projects untouched
  const merged = applyCareerProfileToResume(SAMPLE_RESUME_DATA, SAMPLE_CAREER_PROFILE, {
    sections: ['experience', 'skills'],
    mode: 'merge',
  });

  // Source profile unchanged
  assert.equal(JSON.stringify(SAMPLE_CAREER_PROFILE), profileSnapshot);

  // Selected sections merged cleanly
  assert.ok(merged.experience.some((e) => e.company === 'NovaScale'));
  const allSkills = merged.skills.flatMap((g) => g.items);
  assert.ok(allSkills.includes('Kafka'));
  assert.ok(allSkills.includes('Go'));

  // Unselected sections remained intact
  assert.equal(merged.summary.content, SAMPLE_RESUME_DATA.summary.content);
  assert.equal(merged.projects.length, originalProjectsCount);

  // Creating a fresh resume from Career Profile populates all verified fields independently
  const fresh = createResumeFromCareerProfile(SAMPLE_CAREER_PROFILE, { name: 'Riya Sharma', email: 'riya@example.com' }, 'ats');
  assert.equal(fresh.basics.fullName, 'Riya Sharma');
  assert.equal(fresh.basics.headline, 'Staff Backend Engineer');
  assert.equal(fresh.experience[0].company, 'NovaScale');
  fresh.experience[0].company = 'Edited Company Only In Resume';
  assert.equal(SAMPLE_CAREER_PROFILE.experience[0].company, 'NovaScale');
});

test('folder breadcrumbs, nested subfolder collection, and unified document search/filter/sort work accurately', () => {
  const folders = [
    { id: 'f-root', parentId: null, name: '2026 Job Search' },
    { id: 'f-sub', parentId: 'f-root', name: 'Backend Roles' },
    { id: 'f-other', parentId: null, name: 'Certifications' },
  ];

  const crumbs = buildFolderBreadcrumbs(folders, 'f-sub');
  assert.deepEqual(
    crumbs.map((c) => c.name),
    ['2026 Job Search', 'Backend Roles']
  );

  const descendants = collectDescendantFolderIds(folders, 'f-root');
  assert.equal(descendants.has('f-root'), true);
  assert.equal(descendants.has('f-sub'), true);
  assert.equal(descendants.has('f-other'), false);

  const docs = [
    { id: '1', kind: 'resume', title: 'Backend Resume', folderId: 'f-sub', tags: ['backend', 'node'], isFavorite: true, updatedAt: '2026-12-10T10:00:00Z' },
    { id: '2', kind: 'cover_letter', title: 'Stripe Cover Letter', folderId: 'f-root', tags: ['fintech'], isFavorite: false, updatedAt: '2026-12-12T10:00:00Z' },
    { id: '3', kind: 'career_document', title: 'AWS Cert', fileName: 'aws.pdf', folderId: 'f-other', tags: ['cloud'], isFavorite: false, updatedAt: '2026-12-11T10:00:00Z' },
  ];

  // Folder filter with includeSubfolders=true returns both root and subfolder items
  const inRootTree = filterAndSortUnifiedDocuments(docs, {
    folderId: 'f-root',
    includeSubfolders: true,
    folders,
  });
  assert.equal(inRootTree.length, 2);

  // Tag + favorite + search filters
  const favBackend = filterAndSortUnifiedDocuments(docs, {
    favoritesOnly: true,
    tagFilter: 'backend',
    search: 'Node',
  });
  assert.equal(favBackend.length, 1);
  assert.equal(favBackend[0].id, '1');
});

test('getDueReminders surfaces upcoming interviews and follow-ups, and buildInterviewIcs produces valid RFC 5545 calendar invite', () => {
  const now = new Date('2026-12-15T10:00:00.000Z').getTime();
  const interviews = [
    {
      id: 'iv-1',
      company: 'Acme Cloud',
      position: 'Senior Backend Engineer',
      stage: 'technical',
      status: 'scheduled',
      scheduledAt: '2026-12-15T10:45:00.000Z',
      durationMinutes: 60,
      locationOrLink: 'https://meet.example.com/abc',
      interviewerName: 'Alex Chen',
      notes: 'Focus on distributed systems',
      reminderMinutesBefore: 60,
    },
  ];
  const applications = [
    {
      id: 'app-1',
      company: 'NovaPay',
      position: 'Platform Engineer',
      status: 'applied',
      followUpAt: '2026-12-15T09:00:00.000Z',
    },
  ];

  const reminders = getDueReminders(interviews, applications, now);
  assert.equal(reminders.length, 2);
  assert.equal(reminders[0].urgent, true);

  const ics = buildInterviewIcs(interviews[0]);
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes('SUMMARY:Technical: Senior Backend Engineer at Acme Cloud'));
  assert.ok(ics.includes('LOCATION:https://meet.example.com/abc'));
  assert.ok(ics.includes('END:VCALENDAR'));
});
