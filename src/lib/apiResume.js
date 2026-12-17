import { apiRequest } from './apiClient.js';

export async function apiListResumes({ token, page = 1, limit = 25, search = '' } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search) params.set('search', search);
  return apiRequest(`/resume?${params.toString()}`, { method: 'GET', token, auth: true });
}

export async function apiGetMyResumes({ token } = {}) {
  return apiRequest('/resume/me', { method: 'GET', token, auth: true });
}

export async function apiGetResumeById({ token, id }) {
  return apiRequest(`/resume/${id}`, { method: 'GET', token, auth: true });
}

export async function apiSaveResume({ token, payload, title, templateId, premium, isMaster }) {
  return apiRequest('/resume/save', {
    method: 'POST',
    token,
    auth: true,
    body: { payload, title, templateId, premium, isMaster },
  });
}

export async function apiUpdateResume({ token, id, payload, title, templateId, isMaster, createVersion, versionLabel }) {
  return apiRequest(`/resume/${id}`, {
    method: 'PUT',
    token,
    auth: true,
    body: { payload, title, templateId, isMaster, createVersion, versionLabel },
  });
}

export async function apiDuplicateResume({ token, id }) {
  return apiRequest(`/resume/${id}/duplicate`, {
    method: 'POST',
    token,
    auth: true,
  });
}

export async function apiGetResumeVersions({ token, id }) {
  return apiRequest(`/resume/${id}/versions`, {
    method: 'GET',
    token,
    auth: true,
  });
}

export async function apiRestoreResumeVersion({ token, id, versionId }) {
  return apiRequest(`/resume/${id}/versions/${versionId}/restore`, {
    method: 'POST',
    token,
    auth: true,
  });
}

export async function apiUpdateResumeShare({ token, id, isPublic, regenerateSlug = false }) {
  return apiRequest(`/resume/${id}/share`, {
    method: 'PATCH',
    token,
    auth: true,
    body: { isPublic, regenerateSlug },
  });
}

export async function apiGetPublicResume(slug) {
  return apiRequest(`/resume/public/${encodeURIComponent(slug)}`, {
    method: 'GET',
    auth: false,
    retryOn401: false,
  });
}

export async function apiDeleteResume({ token, id }) {
  return apiRequest(`/resume/${id}`, {
    method: 'DELETE',
    token,
    auth: true,
  });
}

export async function apiImportResumeFile({ file, token } = {}) {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest('/resume/import', {
    method: 'POST',
    token,
    auth: true,
    body: formData,
    isFormData: true,
  });
}

export async function apiGetResumeTemplates() {
  return apiRequest('/resume/templates', { method: 'GET' });
}

export async function apiApplyVerifiedSkillsToResume({ token, id, skillIds = [] }) {
  return apiRequest(`/resume/${encodeURIComponent(id)}/apply-verified-skills`, {
    method: 'POST',
    token,
    auth: true,
    body: { skillIds },
  });
}
