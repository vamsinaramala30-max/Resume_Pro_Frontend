import { apiRequest, buildApiErrorFromResponse, getApiBase, getApiBaseSync, refreshAccessToken } from './apiClient.js';
import { readJSON, STORAGE_KEYS } from './storage.js';
import { clearAuthSession } from './authStore.js';
import { isJwtExpired } from './jwt.js';

export { getApiBase, getApiBaseSync as getAPIUrl };

export async function apiAuthConfig() {
  return apiRequest('/auth/config', { method: 'GET' });
}

export async function apiRegister({ name, email, password, rememberMe = true }) {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: { name, email, password, rememberMe },
  });
}

export async function apiLogin({ email, password, rememberMe = true }) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password, rememberMe },
  });
}

export async function apiGoogleAuth({ credential, rememberMe = true }) {
  return apiRequest('/auth/google', {
    method: 'POST',
    body: { credential, rememberMe },
  });
}

export async function apiVerifyEmail({ email, otp }) {
  return apiRequest('/auth/verify-email', {
    method: 'POST',
    body: { email, otp },
  });
}

export async function apiResendVerify({ email }) {
  return apiRequest('/auth/resend-verify', {
    method: 'POST',
    body: { email },
  });
}

export async function apiEmailLoginRequest({ email }) {
  return apiRequest('/auth/email-login-request', {
    method: 'POST',
    body: { email },
  });
}

export async function apiEmailLoginVerify({ email, otp, rememberMe = true }) {
  return apiRequest('/auth/email-login-verify', {
    method: 'POST',
    body: { email, otp, rememberMe },
  });
}

export async function apiForgotPassword({ email }) {
  return apiRequest('/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
}

export async function apiResetPassword({ email, otp, newPassword }) {
  return apiRequest('/auth/reset-password', {
    method: 'POST',
    body: { email, otp, newPassword },
  });
}

export async function apiLogout() {
  return apiRequest('/auth/logout', { method: 'POST', auth: true, retryOn401: false });
}

export async function apiRefresh() {
  return apiRequest('/auth/refresh', { method: 'POST', retryOn401: false });
}

export async function apiMe(token) {
  return apiRequest('/auth/me', { method: 'GET', token, auth: true });
}

export async function apiUpdateProfile(token, data) {
  return apiRequest('/auth/profile', {
    method: 'PUT',
    token,
    auth: true,
    body: data,
  });
}

export async function apiChangePassword(token, { currentPassword, newPassword }) {
  return apiRequest('/auth/change-password', {
    method: 'POST',
    token,
    auth: true,
    body: { currentPassword, newPassword },
  });
}

export async function apiSubscribe({ email, name }) {
  return apiRequest('/subscribe/subscribe', {
    method: 'POST',
    body: { email, name },
  });
}

export async function apiSendContact(data) {
  return apiRequest('/contact', {
    method: 'POST',
    body: data,
  });
}

export async function apiUploadAvatar(file, token) {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest('/storage/avatar', {
    method: 'POST',
    token,
    auth: true,
    body: formData,
    isFormData: true,
  });
}

export async function apiAIStatus() {
  return apiRequest('/ai/status', { method: 'GET' });
}

export async function apiAIUsage() {
  return apiRequest('/ai/usage', { method: 'GET', auth: true });
}

export async function apiAIChat(messages, resumeContext, { signal, timeoutMs = 45_000 } = {}) {
  return apiRequest('/ai/chat', {
    method: 'POST',
    auth: true,
    body: { messages, resumeContext },
    signal,
    timeoutMs,
  });
}

export async function apiAIStream(messages, resumeContext, { signal } = {}) {
  const base = await getApiBase();
  const send = async (token) =>
    fetch(`${base}/ai/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ messages, resumeContext }),
      credentials: 'include',
      signal,
    });

  const auth = readJSON(STORAGE_KEYS.auth, null);
  let activeToken = auth?.token || null;
  if (activeToken && isJwtExpired(activeToken)) {
    const refreshed = await refreshAccessToken();
    if (refreshed) activeToken = refreshed;
  }

  let response = await send(activeToken);
  if (response.status === 401 && activeToken) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await send(newToken);
    }
  }
  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    if (response.status === 403 && json?.error?.code === 'ACCOUNT_SUSPENDED') {
      clearAuthSession();
    }
    throw buildApiErrorFromResponse(response, json, response.statusText || 'AI stream failed');
  }
  return response.body;
}

export async function apiAIImprove(content, section = 'other', context = {}, mode = 'rewrite') {
  return apiRequest('/ai/improve', {
    method: 'POST',
    auth: true,
    body: { content, section, mode, context },
  });
}

export async function apiAISkills(resumeData, { targetRole = '', jobDescription = '' } = {}) {
  return apiRequest('/ai/skills', {
    method: 'POST',
    auth: true,
    body: { resumeData, targetRole, jobDescription },
  });
}

export async function apiAITailor(resumeData, jobDescription, targetRole = '') {
  return apiRequest('/ai/tailor', {
    method: 'POST',
    auth: true,
    body: { resumeData, jobDescription, targetRole },
  });
}

export async function apiAIATS(resumeData, jobDescription = '', { signal, timeoutMs = 45_000 } = {}) {
  return apiRequest('/ai/ats', {
    method: 'POST',
    auth: true,
    body: { resumeData, jobDescription },
    signal,
    timeoutMs,
  });
}

export async function apiAIDiagnostic(resumeData, jobDescription = '', { signal } = {}) {
  return apiRequest('/ai/analyze', {
    method: 'POST',
    auth: true,
    body: { section: 'ats', data: resumeData, jobDescription },
    signal,
  });
}

export async function apiAISummary(userProfile) {
  return apiRequest('/ai/summary', {
    method: 'POST',
    auth: true,
    body: { userProfile },
  });
}

export async function apiAICoverLetter(payload) {
  return apiRequest('/ai/cover-letter', {
    method: 'POST',
    auth: true,
    body: payload,
  });
}

export async function apiListCoverLetters() {
  return apiRequest('/ai/cover-letters', {
    method: 'GET',
    auth: true,
  });
}

export async function apiSaveCoverLetter(payload) {
  return apiRequest('/ai/cover-letters', {
    method: 'POST',
    auth: true,
    body: payload,
  });
}

export async function apiUpdateCoverLetter(id, payload) {
  return apiRequest(`/ai/cover-letters/${id}`, {
    method: 'PUT',
    auth: true,
    body: payload,
  });
}

export async function apiDeleteCoverLetter(id) {
  return apiRequest(`/ai/cover-letters/${id}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function apiAIMetrics(role, industry) {
  return apiRequest('/ai/metrics', {
    method: 'POST',
    auth: true,
    body: { role, industry },
  });
}

export async function apiAIDeterministic(action, body, { signal } = {}) {
  return apiRequest(`/ai/deterministic/${encodeURIComponent(action)}`, {
    method: 'POST',
    auth: true,
    body,
    signal,
  });
}
