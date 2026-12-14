/**
 * Shared resume configuration for consistent A4 & US Letter layout across Preview, Print, PDF, and DOCX export.
 */

// 1mm = 3.7795275591px at 96 DPI
export const MM_TO_PX = 3.7795275591;

export const PAGE_SIZES = {
  A4: {
    id: 'A4',
    label: 'A4 (210 × 297 mm)',
    shortLabel: 'A4',
    widthMm: 210,
    heightMm: 297,
    jsPdfFormat: 'a4',
    docxWidthTwips: 11906,
    docxHeightTwips: 16838,
  },
  LETTER: {
    id: 'LETTER',
    label: 'US Letter (8.5 × 11 in)',
    shortLabel: 'Letter',
    widthMm: 215.9,
    heightMm: 279.4,
    jsPdfFormat: 'letter',
    docxWidthTwips: 12240,
    docxHeightTwips: 15840,
  },
};

export function getPageDimensions(pageSize = 'A4') {
  const key = String(pageSize || 'A4').toUpperCase() === 'LETTER' ? 'LETTER' : 'A4';
  const spec = PAGE_SIZES[key];
  return {
    ...spec,
    widthPx: Math.round(spec.widthMm * MM_TO_PX),
    heightPx: Math.round(spec.heightMm * MM_TO_PX),
  };
}

export const DENSITY_PRESETS = {
  compact: {
    id: 'compact',
    label: 'Compact',
    marginMm: 12,
    headerPadTopMm: 9,
    headerPadBottomMm: 8,
    bodyPadTopMm: 5.5,
    bodyPadBottomMm: 10,
    sectionGapPx: 10,
    itemGapPx: 6,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    marginMm: 16,
    headerPadTopMm: 12,
    headerPadBottomMm: 10,
    bodyPadTopMm: 7.5,
    bodyPadBottomMm: 13,
    sectionGapPx: 14,
    itemGapPx: 9,
  },
  spacious: {
    id: 'spacious',
    label: 'Spacious',
    marginMm: 19,
    headerPadTopMm: 15,
    headerPadBottomMm: 12,
    bodyPadTopMm: 9.5,
    bodyPadBottomMm: 16,
    sectionGapPx: 18,
    itemGapPx: 12,
  },
};

export function getDensityPreset(density = 'normal') {
  return DENSITY_PRESETS[density] || DENSITY_PRESETS.normal;
}

export const FONT_FAMILIES = {
  inter: {
    id: 'inter',
    label: 'Inter (Clean Sans)',
    css: 'Inter, system-ui, -apple-system, sans-serif',
    pdfFont: 'helvetica',
    docxFont: 'Calibri',
  },
  jakarta: {
    id: 'jakarta',
    label: 'Plus Jakarta Sans',
    css: '"Plus Jakarta Sans", Inter, sans-serif',
    pdfFont: 'helvetica',
    docxFont: 'Arial',
  },
  serif: {
    id: 'serif',
    label: 'Georgia (Executive Serif)',
    css: 'Georgia, "Times New Roman", serif',
    pdfFont: 'times',
    docxFont: 'Georgia',
  },
  mono: {
    id: 'mono',
    label: 'JetBrains Mono (Technical)',
    css: '"JetBrains Mono", ui-monospace, monospace',
    pdfFont: 'courier',
    docxFont: 'Consolas',
  },
};

// Backward-compatible A4 constants
export const PAGE_WIDTH_MM = PAGE_SIZES.A4.widthMm;
export const PAGE_HEIGHT_MM = PAGE_SIZES.A4.heightMm;
export const MARGIN_TOP_MM = 16;
export const MARGIN_BOTTOM_MM = 16;
export const MARGIN_LEFT_MM = 16;
export const MARGIN_RIGHT_MM = 16;
export const CONTENT_WIDTH_MM = PAGE_WIDTH_MM - MARGIN_LEFT_MM - MARGIN_RIGHT_MM;
export const CONTENT_HEIGHT_MM = PAGE_HEIGHT_MM - MARGIN_TOP_MM - MARGIN_BOTTOM_MM;

export const PAGE_WIDTH_PX = Math.round(PAGE_WIDTH_MM * MM_TO_PX);
export const PAGE_HEIGHT_PX = Math.round(PAGE_HEIGHT_MM * MM_TO_PX);
export const CONTENT_WIDTH_PX = Math.round(CONTENT_WIDTH_MM * MM_TO_PX);
export const CONTENT_HEIGHT_PX = Math.round(CONTENT_HEIGHT_MM * MM_TO_PX);

export function safeText(value, maxLength = 500) {
  if (!value) return '';
  const str = String(value);
  if (str.length <= maxLength) return str;
  return `${str.substring(0, maxLength)}...`;
}
