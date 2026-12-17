import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

import { classifyClientSkillEvidence } from '../src/lib/skills/skillEvidenceClient.js';
import { calculateATSScore } from '../src/lib/atsScore.js';
import { applyCareerProfileToResume } from '../src/lib/career/careerHelpers.js';
import { exportResumeToPdf } from '../src/lib/export/pdfExporter.js';
import { exportResumeToDocx } from '../src/lib/export/docxExporter.js';
import { SAMPLE_RESUME_DATA } from '../src/lib/templateSamples.js';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_ROOT = path.resolve(__dirname, '..');

test('classifyClientSkillEvidence distinguishes assessed, pending, project, experience, and self-reported skills cleanly', () => {
  const resume = {
    experience: [
      {
        role: 'Backend Developer',
        company: 'FinScale',
        summary: 'Built TypeScript services with Docker.',
        bullets: ['Maintained high-throughput Node.js APIs.'],
      },
    ],
    projects: [
      {
        name: 'VectorVault',
        techStack: ['Python', 'Redis'],
        description: 'Semantic cache engine.',
      },
    ],
    skills: [{ category: 'Listed', items: ['Python', 'Figma', 'Docker'] }],
  };

  const requirements = [
    { skillId: 'sk-py', skillName: 'Python', status: 'completed', bestScorePercent: 90, proficiencyBand: 'advanced' },
    { skillId: 'sk-sql', skillName: 'SQL', status: 'completed', bestScorePercent: 84, proficiencyBand: 'intermediate' },
    { skillId: 'sk-re', skillName: 'React', status: 'pending' },
  ];

  const ev = classifyClientSkillEvidence({ resume, requirements });

  const py = ev.byKey.get('python');
  assert.equal(py.isAssessed, true);
  assert.equal(py.isProjectSupported, true);
  assert.equal(py.onResume, true);
  assert.equal(py.bestScorePercent, 90);

  const sql = ev.byKey.get('sql');
  assert.equal(sql.isAssessed, true);
  assert.equal(sql.onResume, false);
  assert.equal(sql.isExperienceSupported, false);
  assert.ok(ev.suggestedForResume.some((s) => s.name === 'SQL'));

  const figma = ev.byKey.get('figma');
  assert.equal(figma.isAssessed, false);
  assert.equal(figma.isSelfReported, true);
  assert.equal(figma.isExperienceSupported, false);

  const docker = ev.byKey.get('docker');
  assert.equal(docker.isExperienceSupported, true);
  assert.equal(docker.onResume, true);

  const react = ev.byKey.get('react');
  assert.equal(react.isPendingAssessment, true);
  assert.equal(react.isAssessed, false);
});

test('calculateATSScore computes deterministic structure, completeness, formatting, readability, and keyword backing scores', () => {
  const emptyRes = calculateATSScore({ basics: { fullName: '' } });
  assert.ok(emptyRes.total < 20);
  assert.equal(emptyRes.sectionCompletenessScore, 0);

  const sampleRes = calculateATSScore(SAMPLE_RESUME_DATA);
  assert.ok(sampleRes.total >= 75);
  assert.equal(sampleRes.sectionCompletenessScore, 100);
  assert.ok(sampleRes.formattingScore >= 80);
  assert.ok(sampleRes.readabilityScore >= 70);
  assert.ok(sampleRes.keywordRelevanceScore > 0);
});

test('AssessmentGateNotice & SkillsSection render pending/assessed/supported states cleanly via Vite SSR', async () => {
  const vite = await createServer({
    root: FRONTEND_ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const gateMod = await vite.ssrLoadModule('/src/components/assessments/AssessmentGateNotice.jsx');
    const skillsMod = await vite.ssrLoadModule('/src/components/builder/sections/SkillsSection.jsx');
    const AssessmentGateNotice = gateMod.default;
    const SkillsSection = skillsMod.default;

    const optionalBanner = {
      unlocked: true,
      onboardingCompleted: true,
      requiredTotal: 2,
      requiredCompleted: 1,
      requiredPending: 1,
      requiredFailed: 0,
      pendingSkills: [{ skillId: 'sk-react', skillName: 'React', status: 'pending' }],
      failedSkills: [],
      message: 'Optional assessment recommendation for React.',
    };

    const hiddenByDefaultHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(AssessmentGateNotice, { gate: optionalBanner })
      )
    );
    assert.equal(hiddenByDefaultHtml, '');

    const bannerWithPendingHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(AssessmentGateNotice, {
          gate: optionalBanner,
          showPendingWhenUnlocked: true,
        })
      )
    );
    assert.match(bannerWithPendingHtml, /Assess React/);
    assert.match(bannerWithPendingHtml, /\/skills\/assess\/sk-react/);

    const unlockedWithPending = {
      unlocked: true,
      onboardingCompleted: true,
      requiredTotal: 2,
      requiredCompleted: 1,
      requiredPending: 1,
      requiredFailed: 0,
      pendingSkills: [{ skillId: 'sk-react', skillName: 'React', status: 'pending' }],
      failedSkills: [],
    };

    const pendingBannerHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(AssessmentGateNotice, {
          gate: unlockedWithPending,
          variant: 'banner',
          showPendingWhenUnlocked: true,
        })
      )
    );
    assert.match(pendingBannerHtml, /Optional Skill Verification/);
    assert.match(pendingBannerHtml, /React/);
    assert.match(pendingBannerHtml, /continue building resumes freely/);

    const skillsHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(SkillsSection, {
          skills: [{ id: 'g1', category: 'Core', items: ['Python', 'Figma'] }],
          experience: [{ id: 'e1', role: 'Dev', company: 'Co', summary: 'Used Docker', bullets: [] }],
          projects: [{ id: 'p1', name: 'App', techStack: ['Redis'], description: '' }],
          backendSkillEvidence: {
            assessed: [{ name: 'Python', bestScorePercent: 92, proficiencyBand: 'advanced' }],
            pendingAssessment: [{ skillId: 'sk-re', name: 'React', isPendingAssessment: true }],
          },
          onChange: () => {},
          onMoveItem: () => {},
        })
      )
    );
    assert.match(skillsHtml, /Assessed 92%/);
    assert.match(skillsHtml, /Self-Reported/);
    assert.match(skillsHtml, /Experience/);
    assert.match(skillsHtml, /Project/);
  } finally {
    await vite.close();
  }
});

test('applyCareerProfileToResume & PDF/DOCX exporters preserve Schema v2 content including credentialId consistently', async () => {
  const profile = {
    headline: 'Backend Engineer',
    summary: 'Designs reliable APIs.',
    careerObjective: 'Build fault-tolerant financial systems.',
    experience: [
      {
        id: 'exp-1',
        role: 'Backend Developer',
        company: 'FinScale',
        startDate: 'Jan 2023',
        current: true,
        summary: 'API engineering.',
        bullets: ['Built REST services with automated tests.'],
      },
    ],
    education: [{ id: 'edu-1', degree: 'B.Tech', fieldOfStudy: 'CS', institution: 'VIT', endDate: '2022' }],
    projects: [{ id: 'proj-1', name: 'TraceKit', techStack: ['Python', 'PostgreSQL'], description: 'Distributed tracer.' }],
    certifications: [{ id: 'cert-1', name: 'AWS Solutions Architect', issuer: 'AWS', issueDate: '2024', credentialId: 'AWS-SA-9981' }],
    skills: [{ id: 'sk-1', category: 'Assessed', items: ['Python'], entries: [{ name: 'Python', level: 'advanced', yearsOfExperience: null }] }],
  };

  const applied = applyCareerProfileToResume(null, profile, {
    user: { name: 'Asha Dev', email: 'asha@example.com' },
  });

  const pdfOut = await exportResumeToPdf(applied, { templateId: 'ats', returnBytes: true });
  const parser = new PDFParse({ data: Buffer.from(pdfOut.bytes) });
  try {
    const extracted = await parser.getText();
    assert.ok(extracted.text.includes('Asha Dev'));
    assert.ok(extracted.text.includes('FinScale'));
    assert.ok(extracted.text.includes('TraceKit'));
    assert.ok(extracted.text.includes('AWS-SA-9981'));
  } finally {
    await parser.destroy();
  }

  const docxOut = await exportResumeToDocx(applied, { templateId: 'ats', returnBuffer: true });
  const extractedDocx = await mammoth.extractRawText({ buffer: docxOut.buffer });
  assert.ok(extractedDocx.value.includes('Asha Dev'));
  assert.ok(extractedDocx.value.includes('FinScale'));
  assert.ok(extractedDocx.value.includes('TraceKit'));
  assert.ok(extractedDocx.value.includes('AWS-SA-9981'));
});
