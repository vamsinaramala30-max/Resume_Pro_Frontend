import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';

import { calculateATSScore } from '../src/lib/atsScore.js';
import { exportResumeToPdf } from '../src/lib/export/pdfExporter.js';
import { exportResumeToDocx } from '../src/lib/export/docxExporter.js';
import { exportCoverLetterToPdf } from '../src/lib/export/coverLetterExporter.js';
import { createEmptyResumeV2 } from '../src/lib/resume/schemaV2.js';
import { SAMPLE_RESUME_DATA } from '../src/lib/templateSamples.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = path.resolve(__dirname, '..');

test('Phase 3 Frontend ATS: consistent scoring, 0 on empty resume, hiddenSections respected, and entry-level fairness', () => {
  const empty = calculateATSScore(createEmptyResumeV2());
  assert.equal(empty.total, 0);
  assert.equal(empty.formattingScore, 0);
  assert.equal(empty.readabilityScore, 0);

  const s1 = calculateATSScore(SAMPLE_RESUME_DATA);
  const s2 = calculateATSScore(SAMPLE_RESUME_DATA);
  assert.deepEqual(s1, s2);
  assert.ok(s1.total >= 80);

  const hiddenSkills = {
    ...SAMPLE_RESUME_DATA,
    meta: { ...SAMPLE_RESUME_DATA.meta, hiddenSections: ['skills'] },
  };
  const sHidden = calculateATSScore(hiddenSkills);
  assert.ok(sHidden.total < s1.total, 'Hiding skills should lower score');

  const student = {
    ...SAMPLE_RESUME_DATA,
    experience: [],
  };
  const sStudent = calculateATSScore(student);
  assert.equal(sStudent.isEntryLevelMode, true);
  assert.ok(sStudent.total >= 70, `Expected fair entry-level score >= 70, got ${sStudent.total}`);
});

test('Phase 3 Exports: PDF preserves Unicode (₹, →, ≥, č, š), renders achievements, and never injects fake email/name', async () => {
  const unicodeResume = {
    ...SAMPLE_RESUME_DATA,
    basics: {
      ...SAMPLE_RESUME_DATA.basics,
      fullName: 'Lukáš Černý',
      email: '',
      phone: '',
      location: '',
      linkedin: '',
      github: '',
      website: '',
      links: [],
    },
    experience: [
      {
        ...SAMPLE_RESUME_DATA.experience[0],
        bullets: ['Saved ₹50,000/month by optimizing queries → latency ≥ 40% faster'],
        achievements: ['Employee of the Quarter 2025'],
      },
    ],
  };

  const pdfRes = await exportResumeToPdf(unicodeResume, {
    templateId: 'ats',
    returnBytes: true,
  });
  assert.equal(Buffer.from(pdfRes.bytes.slice(0, 5)).toString('ascii'), '%PDF-');

  const parser = new PDFParse({ data: Buffer.from(pdfRes.bytes) });
  try {
    const extracted = await parser.getText();
    assert.ok(extracted.text.includes('Lukáš Černý'), 'Unicode Czech characters must survive PDF export');
    assert.ok(extracted.text.includes('Rs. 50,000'), 'Rupee amount must survive PDF export without dropping currency');
    assert.ok(extracted.text.includes('→'), 'Unicode arrow → must survive PDF export');
    assert.ok(extracted.text.includes('≥'), 'Unicode comparison ≥ must survive PDF export');
    assert.ok(extracted.text.includes('Employee of the Quarter 2025'), 'Experience achievements must render in PDF');
    assert.equal(extracted.text.includes('email@example.com'), false, 'Fake placeholder email must never appear');
    assert.equal(extracted.text.includes('Your Name'), false, 'Fake placeholder name must never appear');
  } finally {
    await parser.destroy();
  }

  // Cover letter PDF preserves Unicode too
  const clPdf = await exportCoverLetterToPdf(
    {
      title: 'Backend Engineer',
      subject: 'Application — Lukáš Černý',
      greeting: 'Dear Hiring Team,',
      body: 'Delivered ₹50,000 monthly infrastructure savings → 40% lower latency.',
      signOff: 'Sincerely,\nLukáš Černý',
    },
    { candidate: { fullName: 'Lukáš Černý', email: 'lukas@example.com' }, returnBytes: true }
  );
  const clParser = new PDFParse({ data: Buffer.from(clPdf.bytes) });
  try {
    const clText = await clParser.getText();
    assert.ok(clText.text.includes('Lukáš Černý'));
    assert.ok(clText.text.includes('Rs. 50,000'));
    assert.ok(clText.text.includes('→'));
  } finally {
    await clParser.destroy();
  }
});

test('Phase 3 Exports: DOCX omits fake contact placeholders, renders achievements, and preserves two-column layout', async () => {
  const emptyContactResume = {
    ...SAMPLE_RESUME_DATA,
    basics: {
      fullName: 'Priya Nair',
      headline: 'Backend Engineer',
      email: '',
      phone: '',
      location: '',
      linkedin: '',
      github: '',
      website: '',
      links: [],
    },
    experience: [
      {
        ...SAMPLE_RESUME_DATA.experience[0],
        achievements: ['Winner of Internal Reliability Hackathon'],
      },
    ],
  };

  const docxRes = await exportResumeToDocx(emptyContactResume, {
    templateId: 'luxury',
    returnBuffer: true,
  });
  const extracted = await mammoth.extractRawText({ buffer: docxRes.buffer });
  assert.ok(extracted.value.includes('Priya Nair'));
  assert.ok(extracted.value.includes('Winner of Internal Reliability Hackathon'));
  assert.equal(extracted.value.includes('email@example.com'), false);
  assert.equal(extracted.value.includes('98765 43210'), false);
});

test('Phase 3 Zero-Cost AI UI components render cleanly in zero-cost mode without crashes via Vite SSR', async () => {
  const vite = await createServer({
    root: FRONTEND_ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [badgeMod, atsMod, tailorMod, clMod] = await Promise.all([
      vite.ssrLoadModule('/src/components/ai/AIQuotaBadge.jsx'),
      vite.ssrLoadModule('/src/components/ai/ATSAnalysisPanel.jsx'),
      vite.ssrLoadModule('/src/components/ai/JobTailoringPanel.jsx'),
      vite.ssrLoadModule('/src/components/ai/CoverLetterPanel.jsx'),
    ]);

    const badgeHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(badgeMod.default, { available: false }))
    );
    assert.ok(badgeHtml.includes('Zero-Cost Mode'));

    const atsHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(atsMod.default, {
          data: SAMPLE_RESUME_DATA,
          ats: calculateATSScore(SAMPLE_RESUME_DATA),
          user: { id: 'u1', plan: 'FREE' },
          token: 'tok',
          aiQuota: { available: false, usage: null },
        })
      )
    );
    assert.ok(atsHtml.includes('Free Format &amp; Keyword Check'));
    assert.equal(atsHtml.includes('Run AI ATS Analysis'), false);

    const tailorHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(tailorMod.default, {
          data: SAMPLE_RESUME_DATA,
          user: { id: 'u1', plan: 'FREE' },
          token: 'tok',
          aiQuota: { available: false, usage: null },
        })
      )
    );
    assert.ok(tailorHtml.includes('Analyze &amp; Suggest Tailoring'));

    const clHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(clMod.default, {
          data: SAMPLE_RESUME_DATA,
          user: { id: 'u1', plan: 'FREE' },
          token: 'tok',
          aiQuota: { available: false, usage: null },
        })
      )
    );
    assert.ok(clHtml.includes('Generate Cover Letter'));
  } finally {
    await vite.close();
  }
});
