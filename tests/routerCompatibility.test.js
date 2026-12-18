import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes, matchRoutes } from 'react-router-dom';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = path.resolve(__dirname, '..');

function withDomStubs() {
  const prevWindow = globalThis.window;
  const prevStorage = globalThis.localStorage;
  const storageMap = new Map();

  globalThis.localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
    clear: () => storageMap.clear(),
  };

  if (!globalThis.window) {
    globalThis.window = {
      location: { pathname: '/resumes', search: '', origin: 'http://localhost:5173' },
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
      requestAnimationFrame: (cb) => cb(),
      setInterval: () => 0,
      clearInterval: () => {},
    };
  }

  return () => {
    globalThis.localStorage = prevStorage;
    globalThis.window = prevWindow;
  };
}

test('App.jsx preserves all required routes without obsolete v6 future flags', () => {
  const appSource = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/App.jsx'), 'utf8');
  assert.equal(appSource.includes('routerFuture'), false);
  assert.equal(appSource.includes('v7_startTransition'), false);
  assert.ok(appSource.includes('<Router>'));

  const expectedRoutes = [
    'path="/"',
    'path="/verify"',
    'path="/auth"',
    'path="/select"',
    'path="/builder"',
    'path="/builder/:id"',
    'path="/resume-builder"',
    'path="/normal"',
    'path="/premium"',
    'path="/premium/dashboard"',
    'path="/resumes"',
    'path="/career"',
    'path="/career/documents"',
    'path="/career/jobs"',
    'path="/career/interviews"',
    'path="/career/assistant"',
    'path="/career/profile"',
    'path="/skills"',
    'path="/skills/onboarding"',
    'path="/skills/assess/:skillId"',
    'path="/skills/attempt/:attemptId"',
    'path="/skills/results/:attemptId"',
    'path="/r/:slug"',
    'path="/plans"',
    'path="/templates"',
    'path="/profile"',
    'path="/settings"',
    'path="*"',
  ];

  for (const routeToken of expectedRoutes) {
    assert.ok(appSource.includes(routeToken), `Expected ${routeToken} in src/App.jsx`);
  }
  assert.ok(appSource.includes('<Route path="/builder" element={<AuthGuard><WorkspaceBuilder /></AuthGuard>} />'));
  assert.ok(appSource.includes('<Route path="/resume-builder" element={<AuthGuard><WorkspaceBuilder /></AuthGuard>} />'));
  assert.ok(appSource.includes("navigate('/builder', { replace: true })"));
});

test('React Router v7 preserves AuthGuard, PremiumRoute, GlobalHeader mobile nav, builder, and assessment routes', async () => {
  const restoreDom = withDomStubs();
  const vite = await createServer({
    root: FRONTEND_ROOT,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [
      { default: AuthGuard },
      { default: PremiumRoute },
      { default: GlobalHeader },
      { default: WorkspaceBuilder },
      { default: AssessmentRunner },
      { default: AssessmentReport },
      authStore,
    ] = await Promise.all([
      vite.ssrLoadModule('/src/components/AuthGuard.jsx'),
      vite.ssrLoadModule('/src/components/PremiumRoute.jsx'),
      vite.ssrLoadModule('/src/components/GlobalHeader.jsx'),
      vite.ssrLoadModule('/src/pages/WorkspaceBuilder.jsx'),
      vite.ssrLoadModule('/src/pages/assessments/AssessmentRunner.jsx'),
      vite.ssrLoadModule('/src/pages/assessments/AssessmentReport.jsx'),
      vite.ssrLoadModule('/src/lib/authStore.js'),
    ]);

    // 1. Unauthenticated access to AuthGuard shows session-verification gate without exposing protected children,
    //    and React Router v7 <Navigate> redirects cleanly with preserved location state
    authStore.clearAuthSession();
    const unauthHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/builder/res-123'] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, {
            path: '/builder/:id',
            element: React.createElement(AuthGuard, null, React.createElement('div', null, 'Protected Builder')),
          }),
          React.createElement(Route, {
            path: '/auth',
            element: React.createElement('div', null, 'Auth Redirect Target'),
          }),
        ),
      ),
    );
    assert.match(unauthHtml, /Verifying session/);
    assert.equal(unauthHtml.includes('Protected Builder'), false);

    const authGuardSource = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/components/AuthGuard.jsx'), 'utf8');
    assert.ok(authGuardSource.includes('<Navigate to="/auth" replace state={{ from: location.pathname, error }} />'));

    // Verify React Router v7 route matching & parameter extraction for core routes
    const routeTable = [
      { path: '/' },
      { path: '/auth' },
      { path: '/builder/:id' },
      { path: '/premium/dashboard' },
      { path: '/skills/assess/:skillId' },
      { path: '/skills/results/:attemptId' },
      { path: '/r/:slug' },
      { path: '*' },
    ];
    assert.equal(matchRoutes(routeTable, '/builder/res-123')?.[0]?.params?.id, 'res-123');
    assert.equal(matchRoutes(routeTable, '/skills/assess/sk-python')?.[0]?.params?.skillId, 'sk-python');
    assert.equal(matchRoutes(routeTable, '/skills/results/att-1')?.[0]?.params?.attemptId, 'att-1');
    assert.equal(matchRoutes(routeTable, '/r/priya-nair')?.[0]?.params?.slug, 'priya-nair');
    assert.equal(matchRoutes(routeTable, '/nonexistent-path')?.[0]?.route?.path, '*');

    // 2. Authenticated FREE user hitting PremiumRoute renders <Navigate to="/plans"> (blocks premium content)
    authStore.setAuthSession({
      token: 'jwt-free-user',
      user: { id: 'u1', name: 'Free User', email: 'free@example.com', role: 'user', plan: 'FREE' },
    });
    const freeRedirectHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/premium/dashboard'] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, {
            path: '/premium/dashboard',
            element: React.createElement(PremiumRoute, null, React.createElement('div', null, 'Premium Only Content')),
          }),
          React.createElement(Route, {
            path: '/plans',
            element: React.createElement('div', null, 'Plans Upgrade Target'),
          }),
        ),
      ),
    );
    assert.equal(freeRedirectHtml.includes('Premium Only Content'), false);
    const premiumRouteSource = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/components/PremiumRoute.jsx'), 'utf8');
    assert.ok(premiumRouteSource.includes('<Navigate to="/plans" replace state={{ from: location.pathname, upgrade: true }} />'));

    // 3. Authenticated PRO user accesses PremiumRoute protected content
    const proUser = {
      id: 'u2',
      name: 'Pro User',
      email: 'pro@example.com',
      role: 'user',
      plan: 'PRO',
      subscriptionStatus: 'active',
    };
    authStore.setAuthSession({ token: 'jwt-pro-user', user: proUser });
    const proHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/premium/dashboard'] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, {
            path: '/premium/dashboard',
            element: React.createElement(PremiumRoute, null, React.createElement('div', null, 'Premium Only Content')),
          }),
        ),
      ),
    );
    assert.match(proHtml, /Premium Only Content/);

    // 4. GlobalHeader renders desktop nav + mobile menu trigger across workspace routes
    const headerHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/builder/res-123'] },
        React.createElement(GlobalHeader, {
          user: proUser,
          onLogout: () => {},
          theme: 'light',
          toggleTheme: () => {},
        }),
      ),
    );
    assert.match(headerHtml, /aria-label="Open main navigation menu"/);
    assert.match(headerHtml, /aria-controls="mobile-nav-drawer"/);
    assert.match(headerHtml, /aria-current="page"[^>]*href="\/resumes"/);
    assert.match(headerHtml, /href="\/skills"/);
    assert.match(headerHtml, /href="\/career\/jobs"/);

    // 5. WorkspaceBuilder & Assessment parameter routes render cleanly
    const builderHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/builder/res-123'] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, {
            path: '/builder/:id',
            element: React.createElement(WorkspaceBuilder),
          }),
        ),
      ),
    );
    assert.ok(builderHtml.length > 0);

    const assessHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/skills/assess/sk-python'] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, {
            path: '/skills/assess/:skillId',
            element: React.createElement(AssessmentRunner),
          }),
        ),
      ),
    );
    assert.ok(assessHtml.length > 0);

    const reportHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/skills/results/att-1'] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, {
            path: '/skills/results/:attemptId',
            element: React.createElement(AssessmentReport),
          }),
        ),
      ),
    );
    assert.ok(reportHtml.length > 0);
  } finally {
    await vite.close();
    restoreDom();
  }
});
