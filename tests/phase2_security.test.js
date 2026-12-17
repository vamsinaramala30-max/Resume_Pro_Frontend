import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');

function installStorageWithUser(user) {
  const store = new Map();
  store.set(
    'royalAuth',
    JSON.stringify({
      token: 'test-token',
      user,
      updatedAt: Date.now(),
    })
  );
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
    dispatchEvent() { return true; },
    addEventListener() {},
    removeEventListener() {},
  };
}

test('Phase 2 Frontend: AdminRoute blocks Founder Premium and allows only admin role', async () => {
  const vite = await createServer({
    root: frontendRoot,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { default: AdminRoute } = await vite.ssrLoadModule('/src/components/AdminRoute.jsx');

    // Founder user has lifetime Pro but role='user' -> redirected away from admin route
    installStorageWithUser({
      id: 'founder-1',
      role: 'user',
      isFounderLifetime: true,
      entitlementTier: 'FOUNDER',
      emailVerified: true,
    });

    const founderHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/admin'] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, {
            path: '/admin',
            element: React.createElement(AdminRoute, null, React.createElement('div', null, 'ADMIN_SECRET_PANEL')),
          }),
          React.createElement(Route, {
            path: '/resumes',
            element: React.createElement('div', null, 'REDIRECTED_RESUMES'),
          })
        )
      )
    );
    assert.ok(!founderHtml.includes('ADMIN_SECRET_PANEL'), 'Founder must not see admin content');

    // Admin user sees admin content
    installStorageWithUser({
      id: 'admin-1',
      role: 'admin',
      isFounderLifetime: false,
      emailVerified: true,
    });

    const adminHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/admin'] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, {
            path: '/admin',
            element: React.createElement(AdminRoute, null, React.createElement('div', null, 'ADMIN_SECRET_PANEL')),
          })
        )
      )
    );
    assert.ok(adminHtml.includes('ADMIN_SECRET_PANEL'), 'Admin must access admin route');
  } finally {
    await vite.close();
  }
});

test('Phase 2 Frontend: Auth, Plans, Settings, Profile, vercel.json, and ErrorFallback security contracts', () => {
  const authSrc = fs.readFileSync(path.join(frontendRoot, 'src/pages/Auth.jsx'), 'utf8');
  const plansSrc = fs.readFileSync(path.join(frontendRoot, 'src/pages/Plans.jsx'), 'utf8');
  const modalSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/premium/PremiumUpgradeModal.jsx'), 'utf8');
  const settingsSrc = fs.readFileSync(path.join(frontendRoot, 'src/pages/Settings.jsx'), 'utf8');
  const profileSrc = fs.readFileSync(path.join(frontendRoot, 'src/pages/Profile.jsx'), 'utf8');
  const errFallbackSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/ErrorFallback.jsx'), 'utf8');
  const vercelJson = JSON.parse(fs.readFileSync(path.join(frontendRoot, 'vercel.json'), 'utf8'));

  // Auth handles verification mode & resend & honest unavailable delivery
  assert.ok(authSrc.includes('apiResendVerify'));
  assert.ok(authSrc.includes("'verify-email'"));
  assert.ok(authSrc.includes('EMAIL_NOT_VERIFIED'));
  assert.ok(authSrc.includes('emailDeliveryUnavailable'));

  // Plans & upgrade modal never synthesize client-side premium without backend user object
  assert.ok(!plansSrc.includes("{ ...user, plan: 'PRO', subscriptionStatus: 'active', isPremium: true }"));
  assert.ok(!modalSrc.includes("{ ...user, plan: 'PRO', subscriptionStatus: 'active', isPremium: true }"));
  assert.ok(plansSrc.includes('Upgrade to Yearly'));
  assert.ok(plansSrc.includes('Included in Founder Lifetime'));

  // Settings & Profile display Founder cleanly and verification status
  assert.ok(settingsSrc.includes('Founder Premium (Lifetime)'));
  assert.ok(settingsSrc.includes('Email Verification'));
  assert.ok(profileSrc.includes('FOUNDER'));

  // Production stack traces gated behind DEV
  assert.ok(errFallbackSrc.includes('import.meta.env.DEV && errorInfo?.componentStack'));

  // Security headers present in vercel.json
  const allHeaders = (vercelJson.headers || []).flatMap((h) => h.headers || []).map((x) => x.key);
  assert.ok(allHeaders.includes('X-Content-Type-Options'));
  assert.ok(allHeaders.includes('X-Frame-Options'));
  assert.ok(allHeaders.includes('Referrer-Policy'));
});
