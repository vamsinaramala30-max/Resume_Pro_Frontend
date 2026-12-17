let cachedFonts = null;

function arrayBufferToBase64(buffer) {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(buffer).toString('base64');
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function loadFontBytes(relativePath, viteUrl) {
  // Node.js test/SSR path
  if (typeof process !== 'undefined' && process.versions?.node) {
    const fs = await import('node:fs/promises');
    const url = new URL(relativePath, import.meta.url);
    return fs.readFile(url);
  }
  // Browser runtime path (lazy-fetched chunk only when PDF export runs)
  if (viteUrl && typeof fetch === 'function') {
    const res = await fetch(viteUrl);
    if (!res.ok) throw new Error(`Failed to fetch font asset: ${res.status}`);
    return res.arrayBuffer();
  }
  throw new Error('No font loader available');
}

/**
 * Registers LiberationSans (SIL OFL Unicode TrueType font) on a jsPDF instance.
 * Returns true if Unicode TTF embedding succeeded, false if falling back to WinAnsi core fonts.
 */
export async function registerUnicodePdfFonts(doc) {
  try {
    if (!cachedFonts) {
      const regularUrl = new URL('../../assets/fonts/LiberationSans-Regular.ttf', import.meta.url).href;
      const boldUrl = new URL('../../assets/fonts/LiberationSans-Bold.ttf', import.meta.url).href;
      const [regBuf, boldBuf] = await Promise.all([
        loadFontBytes('../../assets/fonts/LiberationSans-Regular.ttf', regularUrl),
        loadFontBytes('../../assets/fonts/LiberationSans-Bold.ttf', boldUrl),
      ]);
      cachedFonts = {
        regular: arrayBufferToBase64(regBuf),
        bold: arrayBufferToBase64(boldBuf),
      };
    }

    doc.addFileToVFS('LiberationSans-Regular.ttf', cachedFonts.regular);
    doc.addFont('LiberationSans-Regular.ttf', 'LiberationSans', 'normal');
    doc.addFileToVFS('LiberationSans-Bold.ttf', cachedFonts.bold);
    doc.addFont('LiberationSans-Bold.ttf', 'LiberationSans', 'bold');
    return true;
  } catch {
    return false;
  }
}

export function unicodePdfText(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\u20B9/g, 'Rs. ')
    .replace(/\u00A0/g, ' ')
    .replace(/[\x00-\x09\x0B-\x1F\x7F]/g, ' ')
    .trim();
}
