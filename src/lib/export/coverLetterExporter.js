import { jsPDF } from 'jspdf';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import { pdfSafeText } from './pdfExporter.js';
import { registerUnicodePdfFonts, unicodePdfText } from './unicodeFontLoader.js';

function sanitizeFilename(name, ext) {
  const clean = String(name || 'cover-letter')
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `${clean || 'cover-letter'}.${ext}`;
}

export async function exportCoverLetterToPdf(letter, { candidate = {}, returnBytes = false } = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const hasUnicodeFont = await registerUnicodePdfFonts(doc);
  const fontName = hasUnicodeFont ? 'LiberationSans' : 'helvetica';
  const formatText = hasUnicodeFont ? unicodePdfText : pdfSafeText;
  const marginX = 20;
  const maxWidth = 170;
  let y = 22;

  const ensureSpace = (needed = 8) => {
    if (y + needed > 277) {
      doc.addPage();
      y = 22;
    }
  };

  if (candidate.fullName) {
    doc.setFont(fontName, 'bold');
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(formatText(candidate.fullName), marginX, y);
    y += 6;
  }

  const contactLine = [candidate.email, candidate.phone, candidate.location]
    .filter(Boolean)
    .map(formatText)
    .join('  |  ');
  if (contactLine) {
    doc.setFont(fontName, 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(contactLine, marginX, y);
    y += 5;
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(marginX, y, marginX + maxWidth, y);
  y += 10;

  if (letter.subject) {
    ensureSpace(8);
    doc.setFont(fontName, 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    const subjLines = doc.splitTextToSize(formatText(`Subject: ${letter.subject}`), maxWidth);
    doc.text(subjLines, marginX, y);
    y += subjLines.length * 5.2 + 5;
  }

  if (letter.greeting) {
    ensureSpace(7);
    doc.setFont(fontName, 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    doc.text(formatText(letter.greeting), marginX, y);
    y += 8;
  }

  const paragraphs = String(letter.body || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  doc.setFont(fontName, 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);

  for (const para of paragraphs) {
    const lines = doc.splitTextToSize(formatText(para), maxWidth);
    for (const line of lines) {
      ensureSpace(6);
      doc.text(line, marginX, y);
      y += 5.3;
    }
    y += 3.5;
  }

  if (letter.signOff) {
    y += 2;
    const signLines = String(letter.signOff).split('\n').map((l) => l.trim()).filter(Boolean);
    for (const sl of signLines) {
      ensureSpace(6);
      doc.text(formatText(sl), marginX, y);
      y += 5.5;
    }
  }

  const filename = sanitizeFilename(letter.title || letter.companyName || 'cover-letter', 'pdf');
  if (returnBytes) {
    return { filename, bytes: new Uint8Array(doc.output('arraybuffer')), pageCount: doc.getNumberOfPages() };
  }
  doc.save(filename);
  return { filename, pageCount: doc.getNumberOfPages() };
}

export async function exportCoverLetterToDocx(letter, { candidate = {}, returnBuffer = false } = {}) {
  const children = [];

  if (candidate.fullName) {
    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [new TextRun({ text: candidate.fullName, bold: true, size: 30, font: 'Calibri' })],
      })
    );
  }

  const contactLine = [candidate.email, candidate.phone, candidate.location].filter(Boolean).join('  |  ');
  if (contactLine) {
    children.push(
      new Paragraph({
        spacing: { after: 220 },
        children: [new TextRun({ text: contactLine, size: 19, color: '475569', font: 'Calibri' })],
      })
    );
  }

  if (letter.subject) {
    children.push(
      new Paragraph({
        spacing: { after: 200 },
        children: [new TextRun({ text: `Subject: ${letter.subject}`, bold: true, size: 22, font: 'Calibri' })],
      })
    );
  }

  if (letter.greeting) {
    children.push(
      new Paragraph({
        spacing: { after: 180 },
        children: [new TextRun({ text: letter.greeting, size: 22, font: 'Calibri' })],
      })
    );
  }

  const paragraphs = String(letter.body || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  for (const para of paragraphs) {
    children.push(
      new Paragraph({
        spacing: { after: 180, line: 276 },
        children: [new TextRun({ text: para, size: 22, font: 'Calibri' })],
      })
    );
  }

  if (letter.signOff) {
    const signLines = String(letter.signOff).split('\n').map((l) => l.trim()).filter(Boolean);
    signLines.forEach((line, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: idx === 0 ? 120 : 0, after: 40 },
          children: [new TextRun({ text: line, size: 22, font: 'Calibri' })],
        })
      );
    });
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4 twips
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        children,
      },
    ],
  });

  const filename = sanitizeFilename(letter.title || letter.companyName || 'cover-letter', 'docx');
  if (returnBuffer) {
    const buffer = await Packer.toBuffer(doc);
    return { filename, buffer };
  }

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { filename };
}
