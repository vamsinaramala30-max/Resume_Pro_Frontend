import { readJSON, writeJSON, removeKey, STORAGE_KEYS } from './storage.js';
import { isJwtExpired } from './jwt.js';

const metaEnv = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {};
const isDev = Boolean(metaEnv.DEV);

export function resolveApiBase() {
  const configured = metaEnv.VITE_API_URL || metaEnv.VITE_BACKEND_URL;
  if (configured && configured !== 'null' && configured !== 'undefined' && String(configured).trim()) {
    const clean = String(configured).trim().replace(/\/$/, '');
    return clean.endsWith('/api') ? clean : `${clean}/api`;
  }
  if (isDev) {
    return '/api';
  }
  // Fallback for same-origin proxy deployments
  return '/api';
}

const API_BASE = resolveApiBase();

export function getApiBaseSync() {
  return API_BASE;
}

export async function getApiBase() {
  return API_BASE;
}

let refreshPromise = null;
let lastProactiveRefreshAt = 0;
let lastFailedRefreshToken = null;
const inFlightGets = new Map();

function syncSessionHint(enabled) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (enabled) localStorage.setItem('rp_has_session', '1');
    else localStorage.removeItem('rp_has_session');
  } catch {
    // ignore storage errors
  }
}

async function attemptRefreshSession(sourceToken = null) {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.token) {
          if (sourceToken) lastFailedRefreshToken = sourceToken;
          if (res.status === 401 || res.status === 403) {
            removeKey(STORAGE_KEYS.auth);
            syncSessionHint(false);
            window.dispatchEvent(new Event('royal-auth-updated'));
          }
          return {
            token: null,
            rejected: res.status === 401 || res.status === 403,
            status: res.status,
            code: data?.error?.code || data?.code,
            message: extractApiErrorMessage(data, res.statusText || 'Session expired'),
          };
        }
        lastFailedRefreshToken = null;
        const existing = readJSON(STORAGE_KEYS.auth, {}) || {};
        const nextAuth = {
          ...existing,
          token: data.token,
          user: data.user || existing.user,
          updatedAt: Date.now(),
        };
        writeJSON(STORAGE_KEYS.auth, nextAuth);
        syncSessionHint(true);
        window.dispatchEvent(new Event('royal-auth-updated'));
        return { token: data.token, rejected: false };
      } catch {
        return { token: null, rejected: false };
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

export async function refreshAccessToken() {
  const result = await attemptRefreshSession();
  return result?.token || null;
}

export function extractApiErrorMessage(json, fallback = 'Request failed') {
  if (!json) return fallback;
  if (typeof json.error === 'string') return json.error;
  if (json.error?.message) return json.error.message;
  if (json.message) return json.message;
  return fallback;
}

export function parseRetryAfterSeconds(headers, json) {
  const detailVal = Number(json?.error?.details?.retryAfterSeconds ?? json?.details?.retryAfterSeconds);
  if (Number.isFinite(detailVal) && detailVal > 0) {
    return Math.ceil(detailVal);
  }
  if (!headers || typeof headers.get !== 'function') return null;

  const retryAfter = headers.get('retry-after');
  if (retryAfter) {
    const secs = Number(retryAfter);
    if (Number.isFinite(secs) && secs > 0) {
      return Math.ceil(secs);
    }
    const ts = Date.parse(retryAfter);
    if (Number.isFinite(ts)) {
      const diffSec = Math.ceil((ts - Date.now()) / 1000);
      if (diffSec > 0) return diffSec;
    }
  }

  const rateLimitReset = headers.get('ratelimit-reset');
  if (rateLimitReset) {
    const resetSecs = Number(rateLimitReset);
    if (Number.isFinite(resetSecs) && resetSecs > 0) {
      return Math.ceil(resetSecs);
    }
  }
  return null;
}

export function buildApiErrorFromResponse(res, json, fallbackMessage = 'Request failed') {
  const errCode = json?.error?.code || json?.code;
  const err = new Error(extractApiErrorMessage(json, fallbackMessage));
  err.status = res?.status;
  err.code = errCode;
  err.details = json?.error?.details || json?.details;
  const retryAfterSeconds = parseRetryAfterSeconds(res?.headers, json);
  if (retryAfterSeconds !== null) {
    err.retryAfterSeconds = retryAfterSeconds;
    err.retryAfterMs = retryAfterSeconds * 1000;
  }
  return err;
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    token: explicitToken,
    auth = false,
    retryOn401 = true,
    isFormData = false,
    signal,
    timeoutMs = 30_000,
  } = options;

  const storedAuth = readJSON(STORAGE_KEYS.auth, null);
  let token = explicitToken || (auth ? storedAuth?.token : null);

  const isAuthEndpoint = path.includes('/auth/refresh') || path.includes('/auth/login');
  const canProactivelyRefresh =
    Boolean(refreshPromise) ||
    (token !== lastFailedRefreshToken && Date.now() - lastProactiveRefreshAt > 5_000);
  if (token && retryOn401 && !isAuthEndpoint && isJwtExpired(token) && canProactivelyRefresh) {
    if (!refreshPromise) lastProactiveRefreshAt = Date.now();
    const refreshed = await attemptRefreshSession(token);
    if (refreshed?.token) {
      token = refreshed.token;
    } else if (refreshed?.rejected) {
      const err = new Error(refreshed.message || 'Session expired');
      err.status = refreshed.status;
      err.code = refreshed.code;
      throw err;
    }
  }
  const finalHeaders = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...headers,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const url = path.startsWith('http') ? path : `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  const isDedupeEligibleGet =
    String(method).toUpperCase() === 'GET' &&
    body === undefined &&
    !signal &&
    retryOn401 &&
    !isAuthEndpoint;
  const dedupeKey = isDedupeEligibleGet ? `${url}::${token || ''}` : null;

  if (dedupeKey && inFlightGets.has(dedupeKey)) {
    return inFlightGets.get(dedupeKey);
  }

  const execute = async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timedOut = false;
    let timeoutId = null;
    const onCallerAbort = () => controller?.abort(signal?.reason);

    if (controller) {
      if (signal) {
        if (signal.aborted) {
          controller.abort(signal.reason);
        } else {
          signal.addEventListener('abort', onCallerAbort, { once: true });
        }
      }
      if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
        timeoutId = setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs);
      }
    }

    let res;
    let json = {};
    try {
      res = await fetch(url, {
        method,
        headers: finalHeaders,
        body: body !== undefined ? (isFormData ? body : JSON.stringify(body)) : undefined,
        credentials: 'include',
        signal: controller ? controller.signal : signal,
      });
      json = await res.json().catch(() => ({}));
    } catch (fetchErr) {
      if (timedOut) {
        const timeoutErr = new Error('Request timed out. Please check your connection and try again.');
        timeoutErr.status = 408;
        timeoutErr.code = 'REQUEST_TIMEOUT';
        throw timeoutErr;
      }
      throw fetchErr;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      if (signal && controller) {
        signal.removeEventListener('abort', onCallerAbort);
      }
    }

    const errCode = json?.error?.code || json?.code;

    const shouldAttemptRefresh =
      res.status === 401 &&
      retryOn401 &&
      token &&
      !path.includes('/auth/refresh') &&
      !path.includes('/auth/login') &&
      errCode !== 'INVALID_PASSWORD';

    if (shouldAttemptRefresh) {
      const refreshResult = await attemptRefreshSession(token);
      if (refreshResult?.token) {
        return apiRequest(path, {
          ...options,
          token: refreshResult.token,
          retryOn401: false,
        });
      }
      if (refreshResult?.rejected) {
        const err = new Error(refreshResult.message || extractApiErrorMessage(json, 'Session expired'));
        err.status = refreshResult.status || res.status;
        err.code = refreshResult.code || errCode;
        throw err;
      }
    }

    if (res.status === 403 && errCode === 'ACCOUNT_SUSPENDED') {
      removeKey(STORAGE_KEYS.auth);
      syncSessionHint(false);
      window.dispatchEvent(new Event('royal-auth-updated'));
    }

    if (!res.ok) {
      throw buildApiErrorFromResponse(res, json, res.statusText || 'Request failed');
    }

    return json;
  };

  if (!dedupeKey) {
    return execute();
  }

  const promise = execute().finally(() => {
    inFlightGets.delete(dedupeKey);
  });
  inFlightGets.set(dedupeKey, promise);
  return promise;
}
