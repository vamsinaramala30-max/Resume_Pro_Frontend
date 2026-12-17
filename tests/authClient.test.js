import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal browser globals for testing frontend auth/API client modules in Node
function installBrowserGlobals() {
  const store = new Map();
  const events = [];

  globalThis.localStorage = {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
    removeItem(k) { store.delete(k); },
    clear() { store.clear(); },
  };

  globalThis.Event = class Event {
    constructor(type) { this.type = type; }
  };

  globalThis.window = {
    dispatchEvent(evt) {
      events.push(evt.type);
      return true;
    },
    addEventListener() {},
    removeEventListener() {},
  };

  return { store, events };
}

test('apiClient refreshes expired token once on 401 and retries request with rotated token', async () => {
  const { store, events } = installBrowserGlobals();
  const { apiRequest } = await import('../src/lib/apiClient.js');
  const { STORAGE_KEYS, readJSON, writeJSON } = await import('../src/lib/storage.js');

  writeJSON(STORAGE_KEYS.auth, {
    token: 'expired-token',
    user: { id: 'u1', email: 'test@example.com', role: 'user' },
    rememberMe: true,
  });

  const calls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, headers: init?.headers });
    if (url.endsWith('/auth/refresh')) {
      return new Response(
        JSON.stringify({
          ok: true,
          token: 'fresh-token',
          user: { id: 'u1', email: 'test@example.com', role: 'user', plan: 'PRO', isPremium: true },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (init?.headers?.Authorization === 'Bearer expired-token') {
      return new Response(
        JSON.stringify({ ok: false, error: { code: 'TOKEN_EXPIRED', message: 'Expired' } }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({ ok: true, items: ['resume-1'] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    const res = await apiRequest('/resume/me', { auth: true });
    assert.deepEqual(res, { ok: true, items: ['resume-1'] });
    assert.equal(calls.length, 3);
    assert.equal(readJSON(STORAGE_KEYS.auth).token, 'fresh-token');
    assert.equal(readJSON(STORAGE_KEYS.auth).user.isPremium, true);
    assert.ok(events.includes('royal-auth-updated'));
    assert.ok(store.has(STORAGE_KEYS.auth));
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('apiClient does NOT refresh or log out user on 401 INVALID_PASSWORD during change-password', async () => {
  installBrowserGlobals();
  const { apiRequest } = await import('../src/lib/apiClient.js');
  const { STORAGE_KEYS, readJSON, writeJSON } = await import('../src/lib/storage.js');

  writeJSON(STORAGE_KEYS.auth, {
    token: 'valid-token',
    user: { id: 'u1', email: 'test@example.com' },
  });

  let refreshCalled = false;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (url.endsWith('/auth/refresh')) {
      refreshCalled = true;
      return new Response('{}', { status: 401 });
    }
    return new Response(
      JSON.stringify({ ok: false, error: { code: 'INVALID_PASSWORD', message: 'Current password is incorrect' } }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    await assert.rejects(
      () => apiRequest('/auth/change-password', { method: 'POST', auth: true, body: {} }),
      (err) => err.status === 401 && err.code === 'INVALID_PASSWORD'
    );
    assert.equal(refreshCalled, false);
    assert.equal(readJSON(STORAGE_KEYS.auth)?.token, 'valid-token');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('apiClient clears auth session when refresh is rejected or account is suspended', async () => {
  installBrowserGlobals();
  const { apiRequest } = await import('../src/lib/apiClient.js');
  const { STORAGE_KEYS, readJSON, writeJSON } = await import('../src/lib/storage.js');

  writeJSON(STORAGE_KEYS.auth, {
    token: 'valid-token',
    user: { id: 'u1', email: 'test@example.com' },
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ ok: false, error: { code: 'ACCOUNT_SUSPENDED', message: 'Account suspended' } }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );

  try {
    await assert.rejects(
      () => apiRequest('/auth/me', { auth: true }),
      (err) => err.status === 403 && err.code === 'ACCOUNT_SUSPENDED'
    );
    assert.equal(readJSON(STORAGE_KEYS.auth), null);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('frontend RBAC & premium helpers enforce founder/admin separation and subscription expiry', async () => {
  const { isOwnerUser, isFounderUser, isAdminUser, isPremiumUser } = await import('../src/lib/premium.js');

  assert.equal(isFounderUser({ role: 'user', isFounderLifetime: true, entitlementTier: 'FOUNDER' }), true);
  assert.equal(isOwnerUser({ role: 'user', isFounderLifetime: true }), true);
  assert.equal(isAdminUser({ role: 'admin' }), true);
  assert.equal(isAdminUser({ role: 'owner' }), false);
  assert.equal(isAdminUser({ role: 'user', isFounderLifetime: true, entitlementTier: 'FOUNDER' }), false);
  assert.equal(isAdminUser({ role: 'user' }), false);

  const future = new Date(Date.now() + 86400_000).toISOString();
  const past = new Date(Date.now() - 86400_000).toISOString();
  assert.equal(isPremiumUser({ role: 'user', isFounderLifetime: true, plan: 'FREE' }), true);
  assert.equal(isPremiumUser({ role: 'user', plan: 'PRO', subscriptionStatus: 'active', subscriptionEndDate: future }), true);
  assert.equal(isPremiumUser({ role: 'user', plan: 'PRO', subscriptionStatus: 'canceled', subscriptionEndDate: future }), true);
  assert.equal(isPremiumUser({ role: 'user', plan: 'PRO', subscriptionStatus: 'canceled', subscriptionEndDate: past }), false);
  assert.equal(isPremiumUser({ role: 'user', plan: 'PRO', subscriptionStatus: 'active', subscriptionEndDate: past }), false);
  assert.equal(isPremiumUser({ role: 'user', plan: 'FREE', subscriptionStatus: 'inactive' }), false);
});
