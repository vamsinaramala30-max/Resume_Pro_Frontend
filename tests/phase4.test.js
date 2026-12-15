import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyApprovedTailoringChanges,
  applyApprovedSkillSuggestions,
  buildChatPayloadMessages,
  buildAiProfileContext,
} from '../src/lib/ai/tailorHelpers.js';
import {
  exportCoverLetterToPdf,
  exportCoverLetterToDocx,
} from '../src/lib/export/coverLetterExporter.js';
import { SAMPLE_RESUME_DATA } from '../src/lib/templateSamples.js';
import { PDFParse } from '../../Resume_Pro-Backend/node_modules/pdf-parse/dist/pdf-parse/esm/index.js';
import mammoth from '../../Resume_Pro-Backend/node_modules/mammoth/lib/index.js';

test('applyApprovedTailoringChanges updates only user-approved sections and preserves untouched resume content', () => {
  const originalSnapshot = JSON.stringify(SAMPLE_RESUME_DATA);

  const suggestedChanges = [
    {
      id: 'chg-sum',
      targetSection: 'summary',
      targetIndex: null,
      label: 'Tailor Summary',
      originalText: SAMPLE_RESUME_DATA.summary.content,
      suggestedText: 'Tailored Senior Backend Engineer summary focused on Node.js and distributed systems.',
      reason: 'Aligns summary with backend role.',
    },
    {
      id: 'chg-exp-0',
      targetSection: 'experience',
      targetIndex: 0,
      label: 'Refine Experience #1',
      originalText: '',
      suggestedText: '• Scaled payment APIs to 60k RPM with 99.98% uptime\n• Improved PostgreSQL query latency by 35%',
      reason: 'Highlights backend scalability.',
    },
    {
      id: 'chg-skills',
      targetSection: 'skills',
      targetIndex: null,
      label: 'Add Missing Skills',
      originalText: '',
      suggestedText: 'Terraform, Prometheus',
      suggestedItems: ['Terraform', 'Prometheus'],
      reason: 'Matches JD requirements.',
    },
  ];

  // Approve ONLY summary and skills; leave experience #0 unapproved
  const updated = applyApprovedTailoringChanges(SAMPLE_RESUME_DATA, suggestedChanges, ['chg-sum', 'chg-skills']);

  // Original object was NOT mutated
  assert.equal(JSON.stringify(SAMPLE_RESUME_DATA), originalSnapshot);

  // Approved changes applied
  assert.equal(
    updated.summary.content,
    'Tailored Senior Backend Engineer summary focused on Node.js and distributed systems.'
  );
  const allSkills = updated.skills.flatMap((g) => g.items);
  assert.ok(allSkills.includes('Terraform'));
  assert.ok(allSkills.includes('Prometheus'));

  // Unapproved experience #0 and other sections remain untouched
  assert.deepEqual(updated.experience, SAMPLE_RESUME_DATA.experience);
  assert.deepEqual(updated.education, SAMPLE_RESUME_DATA.education);
  assert.deepEqual(updated.projects, SAMPLE_RESUME_DATA.projects);
  assert.deepEqual(updated.certifications, SAMPLE_RESUME_DATA.certifications);
});

test('applyApprovedSkillSuggestions merges unique skills by category without deleting existing ones', () => {
  const beforeCount = SAMPLE_RESUME_DATA.skills.reduce((acc, g) => acc + g.items.length, 0);
  const existingFirstSkill = SAMPLE_RESUME_DATA.skills[0].items[0];

  const updated = applyApprovedSkillSuggestions(SAMPLE_RESUME_DATA, {
    [SAMPLE_RESUME_DATA.skills[0].category]: [existingFirstSkill, 'GraphQL', 'Rust'],
    'Cloud & DevOps': ['Terraform'],
  });

  const afterSkills = updated.skills.flatMap((g) => g.items);
  assert.ok(afterSkills.includes('Rust'));
  assert.ok(afterSkills.includes('Terraform'));
  assert.equal(afterSkills.length, beforeCount + 2);
});

test('buildChatPayloadMessages preserves context up to limit and excludes welcome/error UI notices', () => {
  const uiMessages = [
    { id: 'welcome', role: 'assistant', text: 'Welcome!' },
    { id: 'u1', role: 'user', text: 'How can I improve my summary?' },
    { id: 'a1', role: 'assistant', text: 'Focus on quantifiable impact.' },
    { id: 'err1', role: 'assistant', text: 'Sorry, error', isError: true },
  ];

  const payload = buildChatPayloadMessages(uiMessages, 'What skills should I highlight?', 20);
  assert.equal(payload.length, 3);
  assert.equal(payload[0].content, 'How can I improve my summary?');
  assert.equal(payload[1].content, 'Focus on quantifiable impact.');
  assert.equal(payload[2].content, 'What skills should I highlight?');

  const ctx = buildAiProfileContext(SAMPLE_RESUME_DATA, { profession: 'Staff Engineer' });
  assert.equal(ctx.basics.fullName, 'Priya Nair');
  assert.ok(ctx.experience.length >= 1);
});

test('exportCoverLetterToPdf and exportCoverLetterToDocx generate valid selectable-text PDF and DOCX files', async () => {
  const letter = {
    title: 'Senior Backend Engineer - Acme Cloud',
    subject: 'Application for Senior Backend Engineer — Priya Nair',
    greeting: 'Dear Hiring Manager,',
    body: 'At FinScale Technologies, I architected distributed Node.js and PostgreSQL APIs handling 60,000 RPM with 99.98% uptime.\n\nI would welcome the opportunity to contribute to Acme Cloud.',
    signOff: 'Sincerely,\nPriya Nair',
  };

  const pdfRes = await exportCoverLetterToPdf(letter, {
    candidate: SAMPLE_RESUME_DATA.basics,
    returnBytes: true,
  });
  assert.equal(Buffer.from(pdfRes.bytes.slice(0, 5)).toString('ascii'), '%PDF-');
  const parser = new PDFParse({ data: Buffer.from(pdfRes.bytes) });
  try {
    const extracted = await parser.getText();
    assert.ok(extracted.text.includes('Priya Nair'));
    assert.ok(extracted.text.includes('Acme Cloud'));
    assert.ok(extracted.text.includes('Dear Hiring Manager,'));
  } finally {
    await parser.destroy();
  }

  const docxRes = await exportCoverLetterToDocx(letter, {
    candidate: SAMPLE_RESUME_DATA.basics,
    returnBuffer: true,
  });
  assert.equal(docxRes.buffer[0], 0x50);
  assert.equal(docxRes.buffer[1], 0x4b);
  const rawDocx = await mammoth.extractRawText({ buffer: docxRes.buffer });
  assert.ok(rawDocx.value.includes('Priya Nair'));
  assert.ok(rawDocx.value.includes('FinScale Technologies'));
  assert.ok(rawDocx.value.includes('Acme Cloud'));
});
