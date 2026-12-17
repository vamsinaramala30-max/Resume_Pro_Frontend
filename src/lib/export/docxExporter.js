import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { normalizeResumePayload } from '../resume/schemaV2.js';
import { FONT_FAMILIES, getDensityPreset, getPageDimensions } from '../resumeConfig.js';
import { SIDEBAR_SECTION_KEYS, getTemplatePreset } from '../resume/templatePresets.js';

function cleanHex(hex, fallback = '1E3A8A') {
  if (!hex || typeof hex !== 'string') return fallback;
  const raw = hex.replace('#', '').trim();
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  return /^[0-9a-fA-F]{6}$/.test(full) ? full.toUpperCase() : fallback;
}

function makeSectionParagraphs(title, accentHex, borderHex, fontName, children) {
  return [
    new Paragraph({
      spacing: { before: 180, after: 80 },
      border: {
        bottom: {
          color: borderHex,
          space: 4,
          style: BorderStyle.SINGLE,
          size: 8,
        },
      },
      children: [
        new TextRun({
          text: title.toUpperCase(),
          bold: true,
          size: 20, // 10pt
          color: accentHex,
          font: fontName,
        }),
      ],
    }),
    ...children,
  ];
}

function renderSectionChildren(key, normalized, fontName, baseHalfPt, customById) {
  const out = [];

  if (key === 'summary' && normalized.summary?.content) {
    out.push(
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({
            text: normalized.summary.content,
            size: baseHalfPt,
            color: '334155',
            font: fontName,
          }),
        ],
      })
    );
  } else if (key === 'experience') {
    for (const exp of normalized.experience || []) {
      const title = [exp.role || 'Role', exp.company].filter(Boolean).join(' — ');
      const dates = [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ');
      const meta = [dates, exp.location, exp.employmentType].filter(Boolean).join(' • ');

      out.push(
        new Paragraph({
          spacing: { before: 80, after: 20 },
          children: [
            new TextRun({ text: title, bold: true, size: baseHalfPt + 1, color: '0F172A', font: fontName }),
          ],
        })
      );
      if (meta) {
        out.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: meta, size: Math.max(16, baseHalfPt - 2), color: '64748B', font: fontName }),
            ],
          })
        );
      }
      if (exp.summary) {
        out.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: exp.summary, size: baseHalfPt, color: '334155', font: fontName })],
          })
        );
      }
      for (const b of (exp.bullets || []).filter(Boolean)) {
        out.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 30 },
            children: [new TextRun({ text: b, size: baseHalfPt, color: '334155', font: fontName })],
          })
        );
      }
      for (const a of (exp.achievements || []).filter(Boolean)) {
        out.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 30 },
            children: [new TextRun({ text: a, size: baseHalfPt, color: '334155', font: fontName })],
          })
        );
      }
    }
  } else if (key === 'projects') {
    for (const proj of normalized.projects || []) {
      const heading = proj.role ? `${proj.name || 'Project'} (${proj.role})` : proj.name || 'Project';
      out.push(
        new Paragraph({
          spacing: { before: 80, after: 20 },
          children: [new TextRun({ text: heading, bold: true, size: baseHalfPt + 1, color: '0F172A', font: fontName })],
        })
      );
      const meta = [
        [proj.startDate, proj.endDate].filter(Boolean).join(' – '),
        proj.url,
        proj.repoUrl,
      ].filter(Boolean).join(' • ');
      if (meta) {
        out.push(
          new Paragraph({
            spacing: { after: 20 },
            children: [new TextRun({ text: meta, size: Math.max(16, baseHalfPt - 2), color: '64748B', font: fontName })],
          })
        );
      }
      if (proj.techStack?.length > 0) {
        out.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [
              new TextRun({
                text: `Tech: ${proj.techStack.join(', ')}`,
                bold: true,
                size: Math.max(16, baseHalfPt - 2),
                color: '475569',
                font: fontName,
              }),
            ],
          })
        );
      }
      if (proj.description) {
        out.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [new TextRun({ text: proj.description, size: baseHalfPt, color: '334155', font: fontName })],
          })
        );
      }
      for (const b of (proj.bullets || []).filter(Boolean)) {
        out.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 25 },
            children: [new TextRun({ text: b, size: baseHalfPt, color: '334155', font: fontName })],
          })
        );
      }
    }
  } else if (key === 'education') {
    for (const edu of normalized.education || []) {
      const deg = [edu.degree || 'Degree', edu.fieldOfStudy].filter(Boolean).join(', ');
      out.push(
        new Paragraph({
          spacing: { before: 70, after: 20 },
          children: [new TextRun({ text: deg, bold: true, size: baseHalfPt + 1, color: '0F172A', font: fontName })],
        })
      );
      const inst = [
        edu.institution,
        edu.location,
        [edu.startDate, edu.endDate].filter(Boolean).join(' – '),
        edu.gradeValue ? `${edu.gradeType || 'Score'}: ${edu.gradeValue}` : '',
      ].filter(Boolean).join(' • ');
      if (inst) {
        out.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [new TextRun({ text: inst, size: baseHalfPt, color: '475569', font: fontName })],
          })
        );
      }
      if (edu.coursework) {
        out.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [
              new TextRun({
                text: `Coursework: ${edu.coursework}`,
                size: Math.max(16, baseHalfPt - 2),
                color: '64748B',
                font: fontName,
              }),
            ],
          })
        );
      }
      for (const h of (edu.highlights || []).filter(Boolean)) {
        out.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 25 },
            children: [new TextRun({ text: h, size: baseHalfPt, color: '334155', font: fontName })],
          })
        );
      }
    }
  } else if (key === 'skills') {
    for (const group of (normalized.skills || []).filter((g) => g.items?.length > 0)) {
      out.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({ text: `${group.category}: `, bold: true, size: baseHalfPt, color: '0F172A', font: fontName }),
            new TextRun({ text: group.items.join(', '), size: baseHalfPt, color: '334155', font: fontName }),
          ],
        })
      );
    }
  } else if (key === 'certifications') {
    for (const c of normalized.certifications || []) {
      const detail = [
        c.issuer ? ` — ${c.issuer}` : '',
        c.issueDate ? ` (${c.issueDate}${c.expiryDate ? ` – ${c.expiryDate}` : ''})` : '',
        c.credentialId ? ` • ID: ${c.credentialId}` : '',
        c.credentialUrl ? ` • ${c.credentialUrl}` : '',
      ].join('');
      out.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 35 },
          children: [
            new TextRun({ text: c.name, bold: true, size: baseHalfPt, color: '0F172A', font: fontName }),
            new TextRun({ text: detail, size: baseHalfPt, color: '334155', font: fontName }),
          ],
        })
      );
    }
  } else if (key === 'achievements') {
    for (const a of normalized.achievements || []) {
      const detail = [a.issuer ? ` (${a.issuer})` : '', a.date ? ` • ${a.date}` : '', a.description ? ` — ${a.description}` : ''].join('');
      out.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 35 },
          children: [
            new TextRun({ text: a.title, bold: true, size: baseHalfPt, color: '0F172A', font: fontName }),
            new TextRun({ text: detail, size: baseHalfPt, color: '334155', font: fontName }),
          ],
        })
      );
    }
  } else if (key === 'languages') {
    const text = (normalized.languages || [])
      .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
      .filter(Boolean)
      .join(' • ');
    if (text) {
      out.push(
        new Paragraph({
          spacing: { after: 50 },
          children: [new TextRun({ text, size: baseHalfPt, color: '334155', font: fontName })],
        })
      );
    }
  } else if (key.startsWith('custom:')) {
    const sec = customById.get(key);
    for (const it of sec?.items || []) {
      const head = [it.title, it.subtitle, it.date].filter(Boolean).join(' — ');
      if (head) {
        out.push(
          new Paragraph({
            spacing: { before: 50, after: 20 },
            children: [new TextRun({ text: head, bold: true, size: baseHalfPt, color: '0F172A', font: fontName })],
          })
        );
      }
      if (it.description) {
        out.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [new TextRun({ text: it.description, size: baseHalfPt, color: '334155', font: fontName })],
          })
        );
      }
      for (const b of (it.bullets || []).filter(Boolean)) {
        out.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 25 },
            children: [new TextRun({ text: b, size: baseHalfPt, color: '334155', font: fontName })],
          })
        );
      }
    }
  }

  return out;
}

const SECTION_TITLES = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  projects: 'Projects',
  education: 'Education',
  skills: 'Skills',
  certifications: 'Certifications',
  achievements: 'Achievements',
  languages: 'Languages',
};

export async function exportResumeToDocx(rawData, options = {}) {
  const normalized = normalizeResumePayload(rawData, options.templateId || rawData?.meta?.design?.templateId || 'ats');
  const design = normalized.meta?.design || {};
  const templateId = options.templateId || design.templateId || 'ats';
  const preset = getTemplatePreset(templateId);
  const pageDims = getPageDimensions(design.pageSize || 'A4');
  const density = getDensityPreset(design.density || 'normal');
  const fontSpec = FONT_FAMILIES[design.fontFamily] || FONT_FAMILIES[preset.defaultFont] || FONT_FAMILIES.inter;
  const fontName = fontSpec.docxFont || 'Calibri';

  const accentHex = cleanHex(
    design.accentColor && templateId !== 'ats' && templateId !== 'minimal' ? design.accentColor : preset.accent,
    '1E3A8A'
  );
  const borderHex = cleanHex(preset.border, 'CBD5E1');
  const headerHex = cleanHex(preset.headerHex, '0F172A');
  const sidebarHex = preset.sidebarBg && preset.sidebarBg !== 'transparent' ? cleanHex(preset.sidebarBg, 'F8FAFC') : null;

  const basePt = Number(design.fontSizePt) || 10.5;
  const baseHalfPt = Math.round(basePt * 2);
  const marginTwips = Math.round(density.marginMm * 56.7);

  const isSingleColumn =
    preset.layout === 'single-ats' ||
    preset.layout === 'single-minimal' ||
    preset.layout === 'single-executive';
  const isLeftSidebar = preset.layout === 'two-column-left';
  const isDarkHeader = preset.layout !== 'single-ats' && preset.layout !== 'single-minimal';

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
  const contactText = contactItems.length > 0 ? contactItems.join('  •  ') : '';

  const headerAlignment = preset.centeredHeader ? AlignmentType.CENTER : AlignmentType.LEFT;

  let photoRun = null;
  if (basics.showPhoto && preset.layout !== 'single-ats' && typeof basics.photoUrl === 'string') {
    const imgMatch = basics.photoUrl.trim().match(/^data:image\/(jpeg|jpg|png);base64,([a-z0-9+/=]+)$/i);
    if (imgMatch) {
      try {
        const rawB64 = imgMatch[2];
        const binStr = typeof Buffer !== 'undefined' ? Buffer.from(rawB64, 'base64') : Uint8Array.from(atob(rawB64), (c) => c.charCodeAt(0));
        photoRun = new ImageRun({
          data: binStr,
          transformation: { width: 64, height: 64 },
        });
      } catch {
        photoRun = null;
      }
    }
  }

  const displayName = basics.fullName || options.title || '';
  const headerParagraphs = [
    ...(photoRun
      ? [
          new Paragraph({
            alignment: headerAlignment,
            spacing: { after: 60 },
            children: [photoRun],
          }),
        ]
      : []),
    ...(displayName
      ? [
          new Paragraph({
            alignment: headerAlignment,
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: displayName,
                bold: true,
                size: 36, // 18pt
                color: isDarkHeader ? 'FFFFFF' : '0F172A',
                font: fontName,
              }),
            ],
          }),
        ]
      : []),
    ...(basics.headline
      ? [
          new Paragraph({
            alignment: headerAlignment,
            spacing: { after: 50 },
            children: [
              new TextRun({
                text: basics.headline,
                bold: true,
                size: 21,
                color: isDarkHeader ? accentHex : '334155',
                font: fontName,
              }),
            ],
          }),
        ]
      : []),
    ...(contactText
      ? [
          new Paragraph({
            alignment: headerAlignment,
            spacing: { after: isDarkHeader ? 40 : 120 },
            ...(isDarkHeader
              ? {}
              : {
                  border: {
                    bottom: {
                      color: preset.layout === 'single-ats' ? accentHex : borderHex,
                      space: 6,
                      style: BorderStyle.SINGLE,
                      size: preset.layout === 'single-ats' ? 12 : 6,
                    },
                  },
                }),
            children: [
              new TextRun({
                text: contactText,
                size: 18, // 9pt
                color: isDarkHeader ? 'E2E8F0' : '475569',
                font: fontName,
              }),
            ],
          }),
        ]
      : []),
  ];

  const contentTwips = Math.max(4000, pageDims.docxWidthTwips - marginTwips * 2);

  const headerBlock = isDarkHeader
    ? new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        columnWidths: [contentTwips],
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: contentTwips, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: headerHex },
                margins: { top: 240, bottom: 240, left: 260, right: 260 },
                borders: {
                  top: { style: BorderStyle.NONE, size: 0, color: headerHex },
                  left: { style: BorderStyle.NONE, size: 0, color: headerHex },
                  right: { style: BorderStyle.NONE, size: 0, color: headerHex },
                  bottom:
                    templateId === 'executive'
                      ? { style: BorderStyle.SINGLE, size: 18, color: accentHex }
                      : { style: BorderStyle.NONE, size: 0, color: headerHex },
                },
                children: headerParagraphs.length > 0 ? headerParagraphs : [new Paragraph({ children: [] })],
              }),
            ],
          }),
        ],
      })
    : headerParagraphs;

  const hidden = new Set(normalized.meta?.hiddenSections || []);
  const customById = new Map((normalized.customSections || []).map((s) => [`custom:${s.id}`, s]));
  const baseOrder = normalized.meta?.sectionOrder || [];
  const unlistedCustomKeys = (normalized.customSections || [])
    .map((s) => `custom:${s.id}`)
    .filter((k) => !baseOrder.includes(k));
  const fullOrder = [...baseOrder, ...unlistedCustomKeys];

  const buildKeysToParagraphs = (keys) => {
    const paragraphs = [];
    for (const key of keys) {
      if (hidden.has(key)) continue;
      const children = renderSectionChildren(key, normalized, fontName, baseHalfPt, customById);
      if (children.length === 0) continue;
      const title = key.startsWith('custom:')
        ? customById.get(key)?.title || 'Additional'
        : SECTION_TITLES[key] || key;
      paragraphs.push(
        ...makeSectionParagraphs(
          title,
          accentHex,
          preset.layout === 'single-ats' ? '1E293B' : borderHex,
          fontName,
          children
        )
      );
    }
    return paragraphs;
  };

  let bodyChildren;
  if (isSingleColumn) {
    bodyChildren = [
      ...(Array.isArray(headerBlock) ? headerBlock : [headerBlock]),
      ...buildKeysToParagraphs(fullOrder),
    ];
  } else {
    const mainKeys = fullOrder.filter((k) => !SIDEBAR_SECTION_KEYS.has(k));
    const sideKeys = fullOrder.filter((k) => SIDEBAR_SECTION_KEYS.has(k));
    const mainParagraphs = buildKeysToParagraphs(mainKeys);
    const sideParagraphs = buildKeysToParagraphs(sideKeys);
    const emptyFallback = [new Paragraph({ children: [] })];

    const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const dividerBorder = { style: BorderStyle.SINGLE, size: 6, color: isLeftSidebar ? accentHex : borderHex };

    const mainWidthTwips = Math.round(contentTwips * 0.66);
    const sideWidthTwips = contentTwips - mainWidthTwips;

    const mainCell = new TableCell({
      width: { size: mainWidthTwips, type: WidthType.DXA },
      margins: { top: 140, bottom: 100, left: isLeftSidebar ? 220 : 0, right: isLeftSidebar ? 0 : 220 },
      borders: {
        top: noBorder,
        bottom: noBorder,
        left: noBorder,
        right: noBorder,
      },
      children: mainParagraphs.length > 0 ? mainParagraphs : emptyFallback,
    });

    const sideCell = new TableCell({
      width: { size: sideWidthTwips, type: WidthType.DXA },
      ...(sidebarHex ? { shading: { type: ShadingType.CLEAR, color: 'auto', fill: sidebarHex } } : {}),
      margins: { top: 140, bottom: 120, left: 160, right: 160 },
      borders: {
        top: noBorder,
        bottom: noBorder,
        left: isLeftSidebar ? noBorder : dividerBorder,
        right: isLeftSidebar ? dividerBorder : noBorder,
      },
      children: sideParagraphs.length > 0 ? sideParagraphs : emptyFallback,
    });

    const layoutTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      columnWidths: isLeftSidebar ? [sideWidthTwips, mainWidthTwips] : [mainWidthTwips, sideWidthTwips],
      rows: [
        new TableRow({
          children: isLeftSidebar ? [sideCell, mainCell] : [mainCell, sideCell],
        }),
      ],
    });

    bodyChildren = [
      ...(Array.isArray(headerBlock) ? headerBlock : [headerBlock]),
      new Paragraph({ spacing: { after: 60 }, children: [] }),
      layoutTable,
    ];
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: pageDims.docxWidthTwips,
              height: pageDims.docxHeightTwips,
            },
            margin: {
              top: isDarkHeader ? Math.round(marginTwips * 0.75) : marginTwips,
              bottom: marginTwips,
              left: marginTwips,
              right: marginTwips,
            },
          },
        },
        children: bodyChildren,
      },
    ],
  });

  const baseName = (normalized.basics.fullName || options.title || 'resume')
    .replace(/[^a-z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase() || 'resume';
  const filename = options.filename || `${baseName}.docx`;

  if (options.returnBuffer) {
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
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { filename };
}
