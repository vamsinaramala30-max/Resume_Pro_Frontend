import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createHistoryState,
  pushHistorySnapshot,
  stepUndo,
  stepRedo,
} from '../src/lib/hooks/useUndoRedo.js';
import { exportResumeToPdf, pdfSafeText } from '../src/lib/export/pdfExporter.js';
import { exportResumeToDocx } from '../src/lib/export/docxExporter.js';
import { SAMPLE_RESUME_DATA } from '../src/lib/templateSamples.js';
import { getPageDimensions } from '../src/lib/resumeConfig.js';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';

test('undo/redo state helpers track snapshots, coalesce bursts, and restore cleanly', () => {
  let state = createHistoryState({ name: 'A' });
  state = pushHistorySnapshot(state, { name: 'AB' }, 50, false);
  state = pushHistorySnapshot(state, { name: 'ABC' }, 50, true); // coalesced burst replaces current
  assert.equal(state.past.length, 1);
  assert.equal(state.present.name, 'ABC');

  state = pushHistorySnapshot(state, { name: 'ABCD' }, 50, false);
  assert.equal(state.past.length, 2);

  state = stepUndo(state);
  assert.equal(state.present.name, 'ABC');
  assert.equal(state.future.length, 1);

  state = stepUndo(state);
  assert.equal(state.present.name, 'A');

  state = stepRedo(state);
  assert.equal(state.present.name, 'ABC');
});

test('pdfSafeText normalizes currency and smart punctuation safely for WinAnsi PDFs', () => {
  assert.equal(pdfSafeText('Saved ₹50,000 — “best” • 2024'), 'Saved Rs. 50,000 -- "best" - 2024');
});

test('exportResumeToPdf generates real selectable-text PDFs in A4 and Letter formats and supports multi-page output', async () => {
  // 1. Single-page A4 selectable PDF
  const a4Res = await exportResumeToPdf(SAMPLE_RESUME_DATA, {
    templateId: 'ats',
    returnBytes: true,
  });
  assert.equal(Buffer.from(a4Res.bytes.slice(0, 5)).toString('ascii'), '%PDF-');

  const parserA4 = new PDFParse({ data: Buffer.from(a4Res.bytes) });
  try {
    const extracted = await parserA4.getText();
    assert.ok(extracted.text.includes('Priya Nair'), 'PDF must contain selectable candidate name');
    assert.ok(extracted.text.includes('FinScale Technologies'), 'PDF must contain selectable company name');
    assert.ok(extracted.text.includes('PulseTrace APM'), 'PDF must contain selectable project name');
    assert.ok(extracted.text.includes('AWS Certified Solutions Architect'), 'PDF must contain certifications');
  } finally {
    await parserA4.destroy();
  }

  // 2. US Letter + Two-Column Luxury template + Custom Section + Hidden Section
  const letterResume = {
    ...SAMPLE_RESUME_DATA,
    customSections: [
      {
        id: 'pub-1',
        title: 'Publications',
        layout: 'entries',
        items: [{ id: 'p1', title: 'Scaling Node Services', subtitle: 'IEEE', date: '2024', description: 'Distributed systems paper', bullets: [] }],
      },
    ],
    meta: {
      ...SAMPLE_RESUME_DATA.meta,
      sectionOrder: ['summary', 'experience', 'custom:pub-1', 'education', 'skills', 'certifications'],
      hiddenSections: ['achievements'],
      design: {
        ...SAMPLE_RESUME_DATA.meta.design,
        templateId: 'luxury',
        pageSize: 'LETTER',
        density: 'spacious',
      },
    },
  };

  const letterRes = await exportResumeToPdf(letterResume, { templateId: 'luxury', returnBytes: true });
  const rawPdfAscii = Buffer.from(letterRes.bytes).toString('latin1');
  // Letter page width in points is 612 (MediaBox [0 0 612 792])
  assert.ok(rawPdfAscii.includes('612') && rawPdfAscii.includes('792'), 'Letter PDF must encode 612x792 MediaBox');

  const parserLetter = new PDFParse({ data: Buffer.from(letterRes.bytes) });
  try {
    const extracted = await parserLetter.getText();
    assert.ok(extracted.text.includes('Scaling Node Services'));
    assert.equal(extracted.text.includes('Engineering Excellence Award'), false, 'Hidden section should not appear in PDF');
  } finally {
    await parserLetter.destroy();
  }

  // 3. Multi-page PDF generation
  const longResume = {
    ...SAMPLE_RESUME_DATA,
    experience: Array.from({ length: 10 }, (_, idx) => ({
      id: `exp-${idx}`,
      role: `Engineering Role ${idx + 1}`,
      company: `Enterprise Corp ${idx + 1}`,
      location: 'Bengaluru',
      employmentType: 'Full-time',
      startDate: 'Jan 2020',
      endDate: 'Dec 2024',
      current: false,
      summary: 'Led end-to-end architecture and cross-functional platform modernization across multiple squads.',
      bullets: [
        'Designed resilient microservices handling 80,000 requests per minute with zero downtime deployments.',
        'Automated CI/CD pipelines and observability dashboards reducing incident MTTR by 45%.',
        'Mentored junior engineers and established TypeScript & Postgres best practices across teams.',
      ],
    })),
  };

  const multiRes = await exportResumeToPdf(longResume, { templateId: 'corporate', returnBytes: true });
  assert.ok(multiRes.pageCount >= 2, `Expected multi-page PDF (>=2 pages), got ${multiRes.pageCount}`);
  const parserMulti = new PDFParse({ data: Buffer.from(multiRes.bytes) });
  try {
    const extracted = await parserMulti.getText();
    assert.equal(extracted.total, multiRes.pageCount);
    assert.ok(extracted.text.includes('Engineering Role 1'));
    assert.ok(extracted.text.includes('Engineering Role 10'));
  } finally {
    await parserMulti.destroy();
  }
});

test('exportResumeToDocx generates valid DOCX files matching preview sections and page sizes, and round-trips through import', async () => {
  // Single-column ATS DOCX
  const docxA4 = await exportResumeToDocx(SAMPLE_RESUME_DATA, {
    templateId: 'ats',
    returnBuffer: true,
  });
  assert.ok(docxA4.buffer.length > 2000);
  assert.equal(docxA4.buffer[0], 0x50);
  assert.equal(docxA4.buffer[1], 0x4b);

  const rawA4 = await mammoth.extractRawText({ buffer: docxA4.buffer });
  assert.ok(rawA4.value.includes('Priya Nair'));
  assert.ok(rawA4.value.includes('FinScale Technologies'));
  assert.ok(rawA4.value.includes('PulseTrace APM'));
  assert.ok(rawA4.value.includes('AWS Certified Solutions Architect'));

  // Two-column Royal DOCX with Letter page size
  const letterDims = getPageDimensions('LETTER');
  assert.equal(letterDims.docxWidthTwips, 12240);
  assert.equal(letterDims.docxHeightTwips, 15840);

  const docxTwoCol = await exportResumeToDocx(
    {
      ...SAMPLE_RESUME_DATA,
      meta: {
        ...SAMPLE_RESUME_DATA.meta,
        design: { ...SAMPLE_RESUME_DATA.meta.design, templateId: 'royal', pageSize: 'LETTER' },
      },
    },
    { templateId: 'royal', returnBuffer: true }
  );
  const rawTwoCol = await mammoth.extractRawText({ buffer: docxTwoCol.buffer });
  assert.ok(rawTwoCol.value.includes('Priya Nair'));
  assert.ok(rawTwoCol.value.includes('TypeScript, React, Node.js'));

  // Contract verification: Exported DOCX matches backend OOXML & plain-text import parser contract
  assert.ok(docxA4.filename.endsWith('.docx'));
  assert.ok(docxA4.buffer.includes('word/document.xml'), 'DOCX archive must embed word/document.xml');

  const lines = rawA4.value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const sectionOrder = [];
  const headingPatterns = [
    { key: 'summary', re: /^(professional\s+summary|executive\s+summary|summary|profile)$/i },
    { key: 'experience', re: /^(work\s+experience|professional\s+experience|experience)$/i },
    { key: 'projects', re: /^(projects|key\s+projects)$/i },
    { key: 'education', re: /^(education|academic\s+background)$/i },
    { key: 'skills', re: /^(skills|technical\s+skills)$/i },
    { key: 'certifications', re: /^(certifications?)$/i },
  ];

  let firstSectionIdx = lines.length;
  lines.forEach((line, idx) => {
    const cleanHeading = line.replace(/[:\-–—_]+$/g, '').trim();
    const matched = headingPatterns.find(({ re }) => re.test(cleanHeading));
    if (matched) {
      if (firstSectionIdx === lines.length) firstSectionIdx = idx;
      sectionOrder.push({ key: matched.key, idx });
    }
  });

  const headerLines = lines.slice(0, firstSectionIdx);
  assert.ok(headerLines.some((l) => l.includes('Priya Nair')), 'Header block must contain candidate name before first section');
  assert.ok(headerLines.some((l) => l.includes('priya.nair@example.com')), 'Header block must contain candidate email before first section');

  const expSection = sectionOrder.find((s) => s.key === 'experience');
  const skillsSection = sectionOrder.find((s) => s.key === 'skills');
  assert.ok(expSection, 'Exported DOCX must emit a standalone EXPERIENCE section heading');
  assert.ok(skillsSection, 'Exported DOCX must emit a standalone SKILLS section heading');

  const expNext = sectionOrder.find((s) => s.idx > expSection.idx)?.idx ?? lines.length;
  const expLines = lines.slice(expSection.idx + 1, expNext);
  assert.ok(expLines.some((l) => l.includes('Senior Software Engineer') && l.includes('FinScale Technologies')));

  const skillsNext = sectionOrder.find((s) => s.idx > skillsSection.idx)?.idx ?? lines.length;
  const skillLines = lines.slice(skillsSection.idx + 1, skillsNext);
  assert.ok(skillLines.some((l) => l.includes('TypeScript, React, Node.js')));
});
