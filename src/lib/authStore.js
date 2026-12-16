import { useEffect, useState } from 'react';
import { readJSON, writeJSON, removeKey, STORAGE_KEYS } from './storage.js';

export function setAuthSession(authPayload) {
  writeJSON(STORAGE_KEYS.auth, authPayload);
  window.dispatchEvent(new Event('royal-auth-updated'));
}

export function updateAuthUser(user) {
  const latest = readJSON(STORAGE_KEYS.auth, {}) || {};
  writeJSON(STORAGE_KEYS.auth, {
    ...latest,
    user,
    updatedAt: Date.now(),
  });
  window.dispatchEvent(new Event('royal-auth-updated'));
}

export function clearAuthSession() {
  removeKey(STORAGE_KEYS.auth);
  window.dispatchEvent(new Event('royal-auth-updated'));
}

export function clearSessionArtifacts() {
  clearAuthSession();
  removeKey(STORAGE_KEYS.resumeDraftWorkspace);
  removeKey(STORAGE_KEYS.resumeDraftNormal);
  removeKey(STORAGE_KEYS.resumeDraftPremium);
  removeKey(STORAGE_KEYS.resumeSavedNormal);
  removeKey(STORAGE_KEYS.resume);
  removeKey('resumepro_ai_chat_v1');
  removeKey('royalNotifications');
  try {
    if (typeof localStorage !== 'undefined') {
      for (let i = localStorage.length - 1; i >= 0; i -= 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith('royalNotifications_')) {
          localStorage.removeItem(key);
        }
      }
    }
  } catch {
    // ignore storage access issues
  }
}

export function useAuth() {
  const [auth, setAuth] = useState(() => readJSON(STORAGE_KEYS.auth, null));

  useEffect(() => {
    const handleStorage = () => setAuth(readJSON(STORAGE_KEYS.auth, null));
    window.addEventListener('storage', handleStorage);
    window.addEventListener('royal-auth-updated', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('royal-auth-updated', handleStorage);
    };
  }, []);

  return {
    user: auth?.user || null,
    token: auth?.token || null,
    auth,
  };
}
