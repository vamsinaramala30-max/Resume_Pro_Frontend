export function isValidEmail(email) {
  // simple, pragmatic email validation
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function isValidOptionalWebUrl(val) {
  const s = String(val ?? '').trim();
  if (!s) return true;
  if (/[\s\u0000-\u001F\u007F]/.test(s)) return false;
  if (/^(javascript|data|vbscript|file):/i.test(s)) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^https?:\/\//i.test(s)) {
    return false;
  }
  const withScheme = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const parsed = new URL(withScheme);
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) return false;
    if (!/^https?:\/\//i.test(s) && !parsed.hostname.includes('.')) return false;
    return true;
  } catch {
    return false;
  }
}

export function toSafeWebHref(val) {
  const s = String(val ?? '').trim();
  if (!s || /[\s\u0000-\u001F\u007F]/.test(s)) return '';
  if (!isValidOptionalWebUrl(s)) return '';
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export function isSafeImageSrc(val) {
  const s = String(val ?? '').trim();
  if (!s) return false;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$/i.test(s)) {
    return true;
  }
  return toSafeWebHref(s) !== '';
}

export function normalizePhone(phone) {
  return String(phone || '').trim();
}

export function clampText(s, max = 120) {
  const str = String(s || '');
  return str.length > max ? str.slice(0, max - 1) + '…' : str;
}
