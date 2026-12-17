import { jsPDF } from 'jspdf';
import { normalizeResumePayload } from '../resume/schemaV2.js';
import { FONT_FAMILIES, getDensityPreset, getPageDimensions } from '../resumeConfig.js';
import { SIDEBAR_SECTION_KEYS, getTemplatePreset } from '../resume/templatePresets.js';
import { registerUnicodePdfFonts, unicodePdfText } from './unicodeFontLoader.js';

function hexToRgb(hex, fallback = [30, 58, 138]) {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return fallback;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

/**
 * Standard PDF built-in fonts use WinAnsi encoding.
 * Replace characters outside WinAnsi safely so glyph spacing never corrupts.
 */
export function pdfSafeText(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\u20B9/g, 'Rs. ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/\u2248/g, '~')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF\n]/g, ' ')
    .trim();
}

function resolvePdfImageData(photoUrl) {
  if (typeof photoUrl !== 'string') return null;
  const trimmed = photoUrl.trim();
  const match = trimmed.match(/^data:image\/(jpeg|jpg|png|webp);base64,([a-z0-9+/=]+)$/i);
  if (!match) return null;
  const rawType = match[1].toUpperCase();
  const format = rawType === 'JPG' ? 'JPEG' : rawType;
  if (format === 'WEBP') return null; // jsPDF supports JPEG and PNG directly
  return { dataUrl: trimmed, format };
}

function wrapLongTokens(text, doc, wrapWidth) {
  const words = String(text || '').split(/(\s+)/);
  const out = [];
  for (const token of words) {
    if (!token || /^\s+$/.test(token)) {
      out.push(token);
      continue;
    }
    if (doc.getTextWidth(token) <= wrapWidth) {
      out.push(token);
    } else {
      // Break long URLs or unbroken identifiers cleanly so they never overflow column margins
      let chunk = '';
      for (const ch of token) {
        if (doc.getTextWidth(chunk + ch) > wrapWidth && chunk) {
          out.push(chunk + ' ');
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      if (chunk) out.push(chunk);
    }
  }
  return out.join('');
}

function buildSectionBlocks(normalized) {
  const hidden = new Set(normalized.meta?.hiddenSections || []);
  const customById = new Map((normalized.customSections || []).map((s) => [`custom:${s.id}`, s]));
  const baseOrder = normalized.meta?.sectionOrder || [];
  const unlistedCustomKeys = (normalized.customSections || [])
    .map((s) => `custom:${s.id}`)
    .filter((k) => !baseOrder.includes(k));
  const fullOrder = [...baseOrder, ...unlistedCustomKeys];

  const blocks = [];

  for (const key of fullOrder) {
    if (hidden.has(key)) continue;

    if (key === 'summary' && normalized.summary?.content) {
      blocks.push({ key, title: 'PROFESSIONAL SUMMARY', type: 'summary', data: normalized.summary.content });
    } else if (key === 'experience' && normalized.experience?.length > 0) {
      blocks.push({ key, title: 'WORK EXPERIENCE', type: 'experience', data: normalized.experience });
    } else if (key === 'projects' && normalized.projects?.length > 0) {
      blocks.push({ key, title: 'PROJECTS', type: 'projects', data: normalized.projects });
    } else if (key === 'education' && normalized.education?.length > 0) {
      blocks.push({ key, title: 'EDUCATION', type: 'education', data: normalized.education });
    } else if (key === 'skills' && normalized.skills?.some((g) => g.items?.length > 0)) {
      blocks.push({
        key,
        title: 'SKILLS',
        type: 'skills',
        data: normalized.skills.filter((g) => g.items?.length > 0),
      });
    } else if (key === 'certifications' && normalized.certifications?.length > 0) {
      blocks.push({ key, title: 'CERTIFICATIONS', type: 'certifications', data: normalized.certifications });
    } else if (key === 'achievements' && normalized.achievements?.length > 0) {
      blocks.push({ key, title: 'ACHIEVEMENTS', type: 'achievements', data: normalized.achievements });
    } else if (key === 'languages' && normalized.languages?.length > 0) {
      blocks.push({ key, title: 'LANGUAGES', type: 'languages', data: normalized.languages });
    } else if (key.startsWith('custom:')) {
      const sec = customById.get(key);
      const validItems = (sec?.items || []).filter(
        (it) => it.title || it.subtitle || it.date || it.description || (it.bullets && it.bullets.some(Boolean))
      );
      if (sec && validItems.length > 0) {
        blocks.push({
          key,
          title: (sec.title || 'ADDITIONAL').toUpperCase(),
          type: 'custom',
          data: { ...sec, items: validItems },
        });
      }
    }
  }

  return blocks;
}

export async function exportResumeToPdf(rawData, options = {}) {
  const normalized = normalizeResumePayload(rawData, options.templateId || rawData?.meta?.design?.templateId || 'ats');
  const design = normalized.meta?.design || {};
  const templateId = options.templateId || design.templateId || 'ats';
  const preset = getTemplatePreset(templateId);
  const pageDims = getPageDimensions(design.pageSize || 'A4');
  const density = getDensityPreset(design.density || 'normal');
  const fontSpec = FONT_FAMILIES[design.fontFamily] || FONT_FAMILIES[preset.defaultFont] || FONT_FAMILIES.inter;
  const pdfFont = fontSpec.pdfFont || 'helvetica';

  const accentHex =
    design.accentColor && templateId !== 'ats' && templateId !== 'minimal'
      ? design.accentColor
      : preset.accent;
  const accentRgb = hexToRgb(accentHex, [30, 58, 138]);
  const borderRgb = hexToRgb(preset.border, [203, 213, 225]);
  const headerRgb = hexToRgb(preset.headerHex, [15, 23, 42]);
  const sidebarRgb = preset.sidebarBg && preset.sidebarBg !== 'transparent'
    ? hexToRgb(preset.sidebarBg, [248, 250, 252])
    : null;

  const basePt = Number(design.fontSizePt) || 10.5;
  const lineRatio = Number(design.lineHeight) || 1.45;
  const ptToMm = 0.352778;
  const lineH = Math.max(3.8, basePt * ptToMm * (lineRatio * 0.85));

  const doc = new jsPDF({
    unit: 'mm',
    format: pageDims.jsPdfFormat,
    orientation: 'portrait',
    compress: true,
  });

  const hasUnicodeFont = await registerUnicodePdfFonts(doc);
  const activePdfFont =
    hasUnicodeFont && pdfFont === 'helvetica'
      ? 'LiberationSans'
      : hasUnicodeFont && /[^\x20-\x7E\xA1-\xFF\n]/.test(JSON.stringify(normalized))
        ? 'LiberationSans'
        : pdfFont;
  const formatText = activePdfFont === 'LiberationSans' ? unicodePdfText : pdfSafeText;

  const marginX = density.marginMm;
  const marginBottom = density.bodyPadBottomMm;
  const pageW = pageDims.widthMm;
  const pageH = pageDims.heightMm;

  const isSingleColumn =
    preset.layout === 'single-ats' ||
    preset.layout === 'single-minimal' ||
    preset.layout === 'single-executive';
  const isLeftSidebar = preset.layout === 'two-column-left';
  const isDarkHeader = preset.layout !== 'single-ats' && preset.layout !== 'single-minimal';
  const isAtsHeader = preset.layout === 'single-ats';

  // Build contact string (never emit fake dummy email/phone)
  const basics = normalized.basics;
  const customLinks = (basics.links || [])
    .map((l) => (l.label && l.url ? `${l.label}: ${l.url}` : l.url || l.label))
    .filter(Boolean);
  const contactItems = [
    basics.email,
    basics.phone,
    basics.location,
    basics.linkedin,
    basics.github,
    basics.website,
    ...customLinks,
  ].filter(Boolean);

  const photoAsset = basics.showPhoto && !isAtsHeader ? resolvePdfImageData(basics.photoUrl) : null;
  const photoSizeMm = photoAsset ? 18 : 0;
  const headerTextX = photoAsset && !preset.centeredHeader ? marginX + photoSizeMm + 5 : marginX;
  const headerTextW = Math.max(40, pageW - marginX - headerTextX);

  const contactLine = contactItems.length > 0 ? formatText(contactItems.join('  |  ')) : '';

  // Measure header height dynamically
  const nameText = formatText(basics.fullName || options.title || '');
  doc.setFont(activePdfFont, 'bold');
  doc.setFontSize(18);
  const nameLines = nameText ? doc.splitTextToSize(nameText, headerTextW) : [];

  let headlineLines = [];
  if (basics.headline) {
    doc.setFont(activePdfFont, 'bold');
    doc.setFontSize(10);
    headlineLines = doc.splitTextToSize(formatText(basics.headline), headerTextW);
  }

  doc.setFont(activePdfFont, 'normal');
  doc.setFontSize(Math.max(8, basePt - 1.5));
  const contactLines = contactLine ? doc.splitTextToSize(wrapLongTokens(contactLine, doc, headerTextW), headerTextW) : [];

  const nameBlockH = Math.max(photoSizeMm ? 6 : 0, nameLines.length * 6.5);
  const headlineBlockH = headlineLines.length * 4.8;
  const contactBlockH = contactLines.length * (lineH * 0.9);
  const headerPadTop = density.headerPadTopMm;
  const headerPadBottom = isAtsHeader || preset.layout === 'single-minimal' ? density.headerPadBottomMm - 2 : density.headerPadBottomMm;
  const textStackH = nameBlockH + headlineBlockH + contactBlockH + 2;
  const headerH = headerPadTop + Math.max(photoSizeMm, textStackH) + headerPadBottom;

  // Draw Header Background
  if (isDarkHeader) {
    doc.setFillColor(...headerRgb);
    doc.rect(0, 0, pageW, headerH, 'F');
    if (templateId === 'executive') {
      doc.setFillColor(...accentRgb);
      doc.rect(0, headerH - 1.1, pageW, 1.1, 'F');
    }
  } else {
    doc.setDrawColor(...(isAtsHeader ? accentRgb : borderRgb));
    doc.setLineWidth(isAtsHeader ? 0.6 : 0.3);
    doc.line(marginX, headerH, pageW - marginX, headerH);
  }

  // Draw optional profile photo (non-ATS templates only)
  let hy = headerPadTop + 5;
  if (photoAsset) {
    try {
      const px = preset.centeredHeader ? pageW / 2 - photoSizeMm / 2 : marginX;
      const py = headerPadTop;
      doc.addImage(photoAsset.dataUrl, photoAsset.format, px, py, photoSizeMm, photoSizeMm);
      if (preset.centeredHeader) {
        hy = py + photoSizeMm + 5.5;
      }
    } catch {
      // Ignore invalid image data gracefully
    }
  }

  // Draw Header Text
  if (nameLines.length > 0) {
    doc.setFont(activePdfFont, 'bold');
    doc.setFontSize(18);
    doc.setTextColor(...(isDarkHeader ? [255, 255, 255] : [15, 23, 42]));
    for (const nl of nameLines) {
      if (preset.centeredHeader) {
        doc.text(nl, pageW / 2, hy, { align: 'center' });
      } else {
        doc.text(nl, headerTextX, hy);
      }
      hy += 6.2;
    }
  }

  if (headlineLines.length > 0) {
    doc.setFont(activePdfFont, 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...(isDarkHeader ? accentRgb : [51, 65, 85]));
    for (const hll of headlineLines) {
      if (preset.centeredHeader) {
        doc.text(hll, pageW / 2, hy, { align: 'center' });
      } else {
        doc.text(hll, headerTextX, hy);
      }
      hy += 4.8;
    }
  }

  if (contactLines.length > 0) {
    doc.setFont(activePdfFont, 'normal');
    doc.setFontSize(Math.max(8, basePt - 1.5));
    doc.setTextColor(...(isDarkHeader ? [230, 236, 245] : [71, 85, 105]));
    for (const cl of contactLines) {
      if (preset.centeredHeader) {
        doc.text(cl, pageW / 2, hy, { align: 'center' });
      } else {
        doc.text(cl, headerTextX, hy);
      }
      hy += lineH * 0.9;
    }
  }

  const contentTopPage1 = headerH + density.bodyPadTopMm;
  const contentTopOtherPages = density.marginMm;

  const blocks = buildSectionBlocks(normalized);

  function renderBlockInColumn(block, state) {
    const { colX, colW, ensureSpace } = state;

    const writeLines = (text, opts = {}) => {
      const {
        size = basePt - 0.5,
        style = 'normal',
        color = [51, 65, 85],
        indent = 0,
        gapAfter = 0,
        bullet = false,
      } = opts;
      const safe = formatText(text);
      if (!safe) return;
      doc.setFont(activePdfFont, style);
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const wrapWidth = Math.max(20, colW - indent - (bullet ? 3.5 : 0));
      const lines = doc.splitTextToSize(wrapLongTokens(safe, doc, wrapWidth), wrapWidth);
      const step = Math.max(3.6, size * ptToMm * (lineRatio * 0.88));
      for (let i = 0; i < lines.length; i++) {
        ensureSpace(step);
        if (bullet && i === 0) {
          doc.text(activePdfFont === 'LiberationSans' ? '•' : '-', colX + indent, state.y);
        }
        doc.text(lines[i], colX + indent + (bullet ? 3.5 : 0), state.y);
        state.y += step;
      }
      state.y += gapAfter;
    };

    const writeSectionHeader = (title) => {
      ensureSpace(12);
      doc.setFont(activePdfFont, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...accentRgb);
      doc.text(formatText(title), colX, state.y);
      state.y += 1.6;
      doc.setDrawColor(...(isAtsHeader ? [30, 41, 59] : borderRgb));
      doc.setLineWidth(0.4);
      doc.line(colX, state.y, colX + colW, state.y);
      state.y += 4.2;
    };

    writeSectionHeader(block.title);

    if (block.type === 'summary') {
      writeLines(block.data, { gapAfter: 2 });
    } else if (block.type === 'experience') {
      for (const exp of block.data) {
        ensureSpace(10);
        const rolePart = [exp.role || 'Role', exp.company].filter(Boolean).join(' -- ');
        const dates = [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' - ');
        const meta = [dates, exp.location, exp.employmentType].filter(Boolean).join(' | ');
        writeLines(rolePart, { size: basePt, style: 'bold', color: [15, 23, 42] });
        if (meta) {
          writeLines(meta, { size: basePt - 1.5, color: [100, 116, 139], gapAfter: 0.8 });
        }
        if (exp.summary) {
          writeLines(exp.summary, { gapAfter: 0.8 });
        }
        for (const b of (exp.bullets || []).filter(Boolean)) {
          writeLines(b, { bullet: true, indent: 1.5, gapAfter: 0.4 });
        }
        for (const a of (exp.achievements || []).filter(Boolean)) {
          writeLines(a, { bullet: true, indent: 1.5, gapAfter: 0.4 });
        }
        state.y += 2;
      }
    } else if (block.type === 'projects') {
      for (const proj of block.data) {
        ensureSpace(9);
        const titleLine = proj.role ? `${proj.name || 'Project'} (${proj.role})` : proj.name || 'Project';
        writeLines(titleLine, { size: basePt, style: 'bold', color: [15, 23, 42] });
        const meta = [
          [proj.startDate, proj.endDate].filter(Boolean).join(' - '),
          proj.url,
          proj.repoUrl,
        ].filter(Boolean).join(' | ');
        if (meta) {
          writeLines(meta, { size: basePt - 1.5, color: [100, 116, 139] });
        }
        if (proj.techStack?.length > 0) {
          writeLines(`Tech: ${proj.techStack.join(', ')}`, { size: basePt - 1.2, style: 'bold', color: [71, 85, 105] });
        }
        if (proj.description) {
          writeLines(proj.description, { gapAfter: 0.6 });
        }
        for (const b of (proj.bullets || []).filter(Boolean)) {
          writeLines(b, { bullet: true, indent: 1.5, gapAfter: 0.4 });
        }
        state.y += 2;
      }
    } else if (block.type === 'education') {
      for (const edu of block.data) {
        ensureSpace(9);
        const deg = [edu.degree || 'Degree', edu.fieldOfStudy].filter(Boolean).join(', ');
        writeLines(deg, { size: basePt, style: 'bold', color: [15, 23, 42] });
        const inst = [
          edu.institution,
          edu.location,
          [edu.startDate, edu.endDate].filter(Boolean).join(' - '),
          edu.gradeValue ? `${edu.gradeType || 'Score'}: ${edu.gradeValue}` : '',
        ].filter(Boolean).join(' | ');
        if (inst) {
          writeLines(inst, { size: basePt - 1, color: [71, 85, 105] });
        }
        if (edu.coursework) {
          writeLines(`Coursework: ${edu.coursework}`, { size: basePt - 1.2, color: [100, 116, 139] });
        }
        for (const h of (edu.highlights || []).filter(Boolean)) {
          writeLines(h, { bullet: true, indent: 1.5 });
        }
        state.y += 1.8;
      }
    } else if (block.type === 'skills') {
      for (const group of block.data) {
        writeLines(`${group.category}: ${group.items.join(', ')}`, { gapAfter: 1 });
      }
    } else if (block.type === 'certifications') {
      for (const cert of block.data) {
        const line = [
          cert.name,
          cert.issuer,
          cert.issueDate ? `(${cert.issueDate}${cert.expiryDate ? ` - ${cert.expiryDate}` : ''})` : '',
          cert.credentialId ? `ID: ${cert.credentialId}` : '',
          cert.credentialUrl,
        ].filter(Boolean).join(' -- ');
        writeLines(line, { bullet: true, indent: 1.5, gapAfter: 0.6 });
      }
    } else if (block.type === 'achievements') {
      for (const ach of block.data) {
        const line = [ach.title, ach.issuer, ach.date, ach.description].filter(Boolean).join(' -- ');
        writeLines(line, { bullet: true, indent: 1.5, gapAfter: 0.6 });
      }
    } else if (block.type === 'languages') {
      const line = block.data
        .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
        .filter(Boolean)
        .join(' | ');
      writeLines(line, { gapAfter: 1.5 });
    } else if (block.type === 'custom') {
      for (const it of block.data.items) {
        const head = [it.title, it.subtitle, it.date].filter(Boolean).join(' -- ');
        if (head) writeLines(head, { style: 'bold', color: [15, 23, 42] });
        if (it.description) writeLines(it.description);
        for (const b of (it.bullets || []).filter(Boolean)) {
          writeLines(b, { bullet: true, indent: 1.5 });
        }
        state.y += 1.2;
      }
    }

    state.y += Math.max(2.5, density.sectionGapPx * 0.25);
  }

  if (isSingleColumn) {
    const state = {
      colX: marginX,
      colW: pageW - marginX * 2,
      y: contentTopPage1,
      page: 1,
      ensureSpace(neededMm) {
        if (state.y + neededMm > pageH - marginBottom) {
          doc.addPage();
          state.page += 1;
          state.y = contentTopOtherPages;
        }
      },
    };
    for (const block of blocks) {
      renderBlockInColumn(block, state);
    }
  } else {
    const totalW = pageW - marginX * 2;
    const gapW = 6;
    const sideW = totalW * 0.33;
    const mainW = totalW - sideW - gapW;
    const sideX = isLeftSidebar ? marginX : marginX + mainW + gapW;
    const mainX = isLeftSidebar ? marginX + sideW + gapW : marginX;

    const drawSidebarDecoration = (pageNum) => {
      const topY = pageNum === 1 ? headerH + 2 : contentTopOtherPages - 2;
      const boxH = pageH - topY - marginBottom + 2;
      if (sidebarRgb) {
        doc.setFillColor(...sidebarRgb);
        doc.rect(sideX - 2, topY, sideW + 4, boxH, 'F');
      }
      doc.setDrawColor(...(isLeftSidebar ? accentRgb : borderRgb));
      doc.setLineWidth(isLeftSidebar ? 0.6 : 0.35);
      const lineX = isLeftSidebar ? sideX + sideW + 2 : sideX - 2;
      doc.line(lineX, topY, lineX, topY + boxH);
    };

    drawSidebarDecoration(1);

    const mainBlocks = blocks.filter((b) => !SIDEBAR_SECTION_KEYS.has(b.key));
    const sideBlocks = blocks.filter((b) => SIDEBAR_SECTION_KEYS.has(b.key));

    let maxPage = 1;

    const mainState = {
      colX: mainX,
      colW: mainW,
      y: contentTopPage1,
      page: 1,
      ensureSpace(neededMm) {
        if (mainState.y + neededMm > pageH - marginBottom) {
          mainState.page += 1;
          if (mainState.page > maxPage) {
            doc.addPage();
            maxPage = mainState.page;
            drawSidebarDecoration(mainState.page);
          } else {
            doc.setPage(mainState.page);
          }
          mainState.y = contentTopOtherPages;
        }
      },
    };

    for (const block of mainBlocks) {
      renderBlockInColumn(block, mainState);
    }

    // Render sidebar starting back on page 1
    doc.setPage(1);
    const sideState = {
      colX: sideX,
      colW: sideW,
      y: contentTopPage1,
      page: 1,
      ensureSpace(neededMm) {
        if (sideState.y + neededMm > pageH - marginBottom) {
          sideState.page += 1;
          if (sideState.page > maxPage) {
            doc.addPage();
            maxPage = sideState.page;
            drawSidebarDecoration(sideState.page);
          } else {
            doc.setPage(sideState.page);
          }
          sideState.y = contentTopOtherPages;
        }
      },
    };

    for (const block of sideBlocks) {
      renderBlockInColumn(block, sideState);
    }
  }

  const baseName = (normalized.basics.fullName || options.title || 'resume')
    .replace(/[^a-z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase() || 'resume';
  const filename = options.filename || `${baseName}.pdf`;
  const pageCount = doc.getNumberOfPages();

  if (options.returnBytes) {
    return {
      filename,
      pageCount,
      bytes: new Uint8Array(doc.output('arraybuffer')),
    };
  }

  doc.save(filename);
  return { filename, pageCount };
}
