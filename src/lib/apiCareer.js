import {
  apiRequest,
  extractApiErrorMessage,
  getApiBaseSync,
  refreshAccessToken,
} from './apiClient.js';
import { readJSON, removeKey, STORAGE_KEYS } from './storage.js';
import { isJwtExpired } from './jwt.js';

function createAuthRequiredError(message = 'Authentication required. Please sign in.', code = 'NO_TOKEN', status = 401) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function clearStoredAuthSession() {
  removeKey(STORAGE_KEYS.auth);
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof Event === 'function') {
    window.dispatchEvent(new Event('royal-auth-updated'));
  }
}

export async function apiGetCareerDashboard() {
  return apiRequest('/career/dashboard', { method: 'GET', auth: true });
}

export async function apiGetCareerProfile() {
  return apiRequest('/career/profile', { method: 'GET', auth: true });
}

export async function apiSaveCareerProfile(profile) {
  return apiRequest('/career/profile', { method: 'PUT', auth: true, body: profile });
}

export async function apiSeedCareerProfileFromResume(resumeId, options = 'merge') {
  const body =
    typeof options === 'string'
      ? { mode: options }
      : {
          mode: options?.mode === 'replace' ? 'replace' : 'merge',
          ...(Array.isArray(options?.sections) ? { sections: options.sections } : {}),
          ...(options?.previewOnly !== undefined ? { previewOnly: Boolean(options.previewOnly) } : {}),
        };
  return apiRequest(`/career/profile/import-from-resume/${resumeId}`, {
    method: 'POST',
    auth: true,
    body,
  });
}

export async function apiPreviewProfileImport({ payload, mode = 'merge', sections } = {}) {
  return apiRequest('/career/profile/import-preview', {
    method: 'POST',
    auth: true,
    body: {
      payload,
      mode: mode === 'replace' ? 'replace' : 'merge',
      ...(Array.isArray(sections) ? { sections } : {}),
    },
  });
}

export async function apiUpdateCareerPreferences(preferences) {
  return apiRequest('/career/profile/preferences', {
    method: 'PATCH',
    auth: true,
    body: preferences,
  });
}

export async function apiUpdateCareerSkills(skills) {
  return apiRequest('/career/profile/skills', {
    method: 'PUT',
    auth: true,
    body: { skills },
  });
}

export async function apiAddProfileSectionItem(section, item) {
  return apiRequest(`/career/profile/sections/${encodeURIComponent(section)}`, {
    method: 'POST',
    auth: true,
    body: item,
  });
}

export async function apiUpdateProfileSectionItem(section, itemId, item) {
  return apiRequest(`/career/profile/sections/${encodeURIComponent(section)}/${encodeURIComponent(itemId)}`, {
    method: 'PUT',
    auth: true,
    body: item,
  });
}

export async function apiDeleteProfileSectionItem(section, itemId) {
  return apiRequest(`/career/profile/sections/${encodeURIComponent(section)}/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    auth: true,
  });
}

// Folders
export async function apiListFolders() {
  return apiRequest('/career/folders', { method: 'GET', auth: true });
}

export async function apiCreateFolder({ name, parentId = null, color = '#c5a059' }) {
  return apiRequest('/career/folders', {
    method: 'POST',
    auth: true,
    body: { name, parentId, color },
  });
}

export async function apiUpdateFolder(id, updates) {
  return apiRequest(`/career/folders/${id}`, {
    method: 'PATCH',
    auth: true,
    body: updates,
  });
}

export async function apiDeleteFolder(id) {
  return apiRequest(`/career/folders/${id}`, { method: 'DELETE', auth: true });
}

// Documents Overview & Organization
export async function apiGetDocumentsOverview() {
  return apiRequest('/career/documents/overview', { method: 'GET', auth: true });
}

export async function apiOrganizeResume(id, updates) {
  return apiRequest(`/career/resumes/${id}/organize`, {
    method: 'PATCH',
    auth: true,
    body: updates,
  });
}

export async function apiOrganizeCoverLetter(id, updates) {
  return apiRequest(`/career/cover-letters/${id}/organize`, {
    method: 'PATCH',
    auth: true,
    body: updates,
  });
}

export async function apiDuplicateCoverLetter(id) {
  return apiRequest(`/career/cover-letters/${id}/duplicate`, {
    method: 'POST',
    auth: true,
  });
}

export async function apiListCoverLetterVersions(id) {
  return apiRequest(`/career/cover-letters/${id}/versions`, {
    method: 'GET',
    auth: true,
  });
}

export async function apiCreateCoverLetterVersion(id, label = '') {
  return apiRequest(`/career/cover-letters/${id}/versions`, {
    method: 'POST',
    auth: true,
    body: { label },
  });
}

export async function apiRestoreCoverLetterVersion(id, versionId) {
  return apiRequest(`/career/cover-letters/${id}/versions/${versionId}/restore`, {
    method: 'POST',
    auth: true,
  });
}

// Uploaded Career Documents
export async function apiUploadCareerDocument({ file, title, docType = 'other', folderId = null, tags = [], notes = '' }) {
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);
  if (docType) formData.append('docType', docType);
  if (folderId) formData.append('folderId', folderId);
  if (tags?.length) formData.append('tags', JSON.stringify(tags));
  if (notes) formData.append('notes', notes);

  return apiRequest('/career/documents/upload', {
    method: 'POST',
    auth: true,
    body: formData,
    isFormData: true,
  });
}

export async function apiUpdateCareerDocument(id, updates) {
  return apiRequest(`/career/documents/${id}`, {
    method: 'PATCH',
    auth: true,
    body: updates,
  });
}

export async function apiDuplicateCareerDocument(id) {
  return apiRequest(`/career/documents/${id}/duplicate`, {
    method: 'POST',
    auth: true,
  });
}

export async function apiDeleteCareerDocument(id) {
  return apiRequest(`/career/documents/${id}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function apiListCareerDocumentVersions(id) {
  return apiRequest(`/career/documents/${id}/versions`, {
    method: 'GET',
    auth: true,
  });
}

export async function apiUploadCareerDocumentVersion(id, { file, label = '' }) {
  const formData = new FormData();
  formData.append('file', file);
  if (label) formData.append('label', label);
  return apiRequest(`/career/documents/${id}/versions`, {
    method: 'POST',
    auth: true,
    body: formData,
    isFormData: true,
  });
}

export async function apiRestoreCareerDocumentVersion(id, versionId) {
  return apiRequest(`/career/documents/${id}/versions/${versionId}/restore`, {
    method: 'POST',
    auth: true,
  });
}

async function fetchProtectedBlob(path, { fallbackFilename = 'document', fallbackError = 'Unable to download document.' } = {}) {
  const base = getApiBaseSync();
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const stored = readJSON(STORAGE_KEYS.auth, null);
  let token = stored?.token || null;

  if (!token) {
    throw createAuthRequiredError('Please sign in to access this protected document.', 'NO_TOKEN', 401);
  }

  if (isJwtExpired(token)) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      token = refreshed;
    } else if (!readJSON(STORAGE_KEYS.auth, null)?.token) {
      throw createAuthRequiredError('Your session has expired. Please sign in again.', 'SESSION_EXPIRED', 401);
    }
  }

  const doFetch = (activeToken) =>
    fetch(url, {
      method: 'GET',
      headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
      credentials: 'include',
    });

  let res = await doFetch(token);
  if (res.status === 401 && token) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      token = refreshed;
      res = await doFetch(token);
    }
  }

  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const errCode = json?.error?.code || json?.code;
    if (res.status === 403 && errCode === 'ACCOUNT_SUSPENDED') {
      clearStoredAuthSession();
    }
    const err = new Error(extractApiErrorMessage(json, fallbackError));
    err.status = res.status;
    err.code = errCode;
    throw err;
  }

  const blob = await res.blob();
  const disp = res.headers.get('content-disposition') || '';
  const match = disp.match(/filename="?([^"]+)"?/i);
  const fileName = match?.[1] || fallbackFilename;
  // Trust only the server's Content-Type header; never fall back to client-guessed MIME types.
  const rawType = res.headers.get('content-type') || '';
  const mimeType = rawType.split(';')[0].trim().toLowerCase();
  return { blob, fileName, mimeType };
}

export async function apiDownloadProtectedFile(path, fallbackFilename = 'document') {
  const { blob, fileName } = await fetchProtectedBlob(path, {
    fallbackFilename,
    fallbackError: 'Unable to download document.',
  });

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return fileName;
}

export async function apiFetchProtectedPreview(path, fallbackFilename = 'document') {
  return fetchProtectedBlob(path, {
    fallbackFilename,
    fallbackError: 'Unable to load document preview.',
  });
}

// Job Applications
export async function apiListApplications() {
  return apiRequest('/career/applications', { method: 'GET', auth: true });
}

export async function apiCreateApplication(payload) {
  return apiRequest('/career/applications', { method: 'POST', auth: true, body: payload });
}

export async function apiUpdateApplication(id, payload) {
  return apiRequest(`/career/applications/${id}`, { method: 'PUT', auth: true, body: payload });
}

export async function apiUpdateApplicationStatus(id, status) {
  return apiRequest(`/career/applications/${id}/status`, {
    method: 'PATCH',
    auth: true,
    body: { status },
  });
}

export async function apiDeleteApplication(id) {
  return apiRequest(`/career/applications/${id}`, { method: 'DELETE', auth: true });
}

// Interviews
export async function apiListInterviews() {
  return apiRequest('/career/interviews', { method: 'GET', auth: true });
}

export async function apiCreateInterview(payload) {
  return apiRequest('/career/interviews', { method: 'POST', auth: true, body: payload });
}

export async function apiUpdateInterview(id, payload) {
  return apiRequest(`/career/interviews/${id}`, { method: 'PUT', auth: true, body: payload });
}

export async function apiDeleteInterview(id) {
  return apiRequest(`/career/interviews/${id}`, { method: 'DELETE', auth: true });
}

// Job & Career Assistance
export async function apiMatchResumesToJob(payload) {
  return apiRequest('/career/assistance/match', { method: 'POST', auth: true, body: payload });
}

export async function apiGenerateInterviewPrep(payload) {
  return apiRequest('/career/assistance/interview-prep', { method: 'POST', auth: true, body: payload });
}

export async function apiListCareerActivities(limit = 25) {
  return apiRequest(`/career/activities?limit=${limit}`, { method: 'GET', auth: true });
}
