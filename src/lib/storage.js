// LocalStorage helpers (used for auth + resume drafts)

export const STORAGE_KEYS = {
  auth: 'royalAuth',
  resume: 'royalResumeData',
  resumeDraftNormal: 'royalResumeDraftNormal',
  resumeDraftPremium: 'royalResumeDraftPremium',
  resumeSavedNormal: 'royalResumeSavedNormal',
  resumeDraftWorkspace: 'resumeProDraftWorkspaceV2',
};

export function readJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Handle quota exceeded gracefully
  }
}

export function removeKey(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export const removeItem = removeKey;
