import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

import {
  isValidOptionalWebUrl,
  toSafeWebHref,
  isSafeImageSrc,
} from '../src/lib/validators.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = path.resolve(__dirname, '..');

function installBrowserMocks() {
  const store = new Map();
  const events = [];

  globalThis.localStorage = {
    get length() {
      return store.size;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
    clear() {
      store.clear();
    },
  };

  globalThis.Event = class Event {
    constructor(type) {
      this.type = type;
    }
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

test('toSafeWebHref and isSafeImageSrc neutralize javascript/data/svg injection URLs', () => {
  assert.equal(toSafeWebHref('github.com/priyanair'), 'https://github.com/priyanair');
  assert.equal(toSafeWebHref('https://example.com/jobs?id=1'), 'https://example.com/jobs?id=1');
  assert.equal(toSafeWebHref('javascript:alert(document.domain)'), '');
  assert.equal(toSafeWebHref('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(toSafeWebHref('vbscript:msgbox(1)'), '');
  assert.equal(isValidOptionalWebUrl('https://jobs.example.com'), true);

  assert.equal(isSafeImageSrc('https://cdn.example.com/avatar.webp'), true);
  assert.equal(isSafeImageSrc('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='), true);
  assert.equal(isSafeImageSrc('data:image/svg+xml;base64,PHN2Zy8+'), false);
  assert.equal(isSafeImageSrc('javascript:alert(1)'), false);
  assert.equal(isSafeImageSrc('file:///etc/passwd'), false);
});

test('clearSessionArtifacts removes user-scoped notifications, AI chat cache, drafts, and auth tokens', async () => {
  const { store } = installBrowserMocks();
  const { clearSessionArtifacts } = await import('../src/lib/authStore.js');
  const { STORAGE_KEYS } = await import('../src/lib/storage.js');

  store.set(STORAGE_KEYS.auth, JSON.stringify({ token: 'tok', user: { id: 'u1' } }));
  store.set('royalNotifications', JSON.stringify([{ id: '1', title: 'Leaked' }]));
  store.set('royalNotifications_user-1', JSON.stringify([{ id: '2', title: 'Scoped' }]));
  store.set('resumepro_ai_chat_v1', JSON.stringify({ messages: [{ text: 'secret' }] }));
  store.set(STORAGE_KEYS.resumeDraftWorkspace, JSON.stringify({ title: 'Draft' }));

  clearSessionArtifacts();

  assert.equal(store.has(STORAGE_KEYS.auth), false);
  assert.equal(store.has('royalNotifications'), false);
  assert.equal(store.has('royalNotifications_user-1'), false);
  assert.equal(store.has('resumepro_ai_chat_v1'), false);
  assert.equal(store.has(STORAGE_KEYS.resumeDraftWorkspace), false);
});

test('apiRequest rejects hanging requests on timeoutMs with 408 REQUEST_TIMEOUT and apiAIStream refreshes expired JWT proactively', async () => {
  installBrowserMocks();
  const { apiRequest } = await import('../src/lib/apiClient.js');
  const { apiAIStream } = await import('../src/lib/api.js');
  const { STORAGE_KEYS, writeJSON } = await import('../src/lib/storage.js');

  // 1. Timeout check
  const origFetch = globalThis.fetch;
  globalThis.fetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const err = new Error('The operation was aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });

  try {
    await assert.rejects(
      () => apiRequest('/health', { timeoutMs: 25 }),
      (err) => err.code === 'REQUEST_TIMEOUT' && err.status === 408
    );

    // 2. apiAIStream proactive refresh when JWT is expired
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const expiredPayload = Buffer.from(JSON.stringify({ id: 'u1', exp: Math.floor(Date.now() / 1000) - 60 })).toString('base64url');
    const expiredJwt = `${header}.${expiredPayload}.sig`;

    writeJSON(STORAGE_KEYS.auth, {
      token: expiredJwt,
      user: { id: 'u1', email: 'stream@example.com' },
    });

    const seenCalls = [];
    globalThis.fetch = async (url, init) => {
      seenCalls.push({ url, auth: init?.headers?.Authorization });
      if (url.endsWith('/auth/refresh')) {
        return new Response(
          JSON.stringify({ ok: true, token: 'refreshed-stream-jwt', user: { id: 'u1' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('ok', { status: 200 });
    };

    const body = await apiAIStream([{ role: 'user', text: 'Help me' }], {});
    assert.ok(body);
    assert.equal(seenCalls[0].url.endsWith('/auth/refresh'), true);
    assert.equal(seenCalls[1].auth, 'Bearer refreshed-stream-jwt');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Vite SSR renders ResumePrintable safely without unsafe image XSS and loads responsive Career/Builder pages cleanly', async () => {
  installBrowserMocks();
  const vite = await createServer({
    root: FRONTEND_ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const printableMod = await vite.ssrLoadModule('/src/components/resume/ResumePrintable.jsx');
    const ResumePrintable = printableMod.default;
    const xssPayload = {
      schemaVersion: 2,
      basics: {
        fullName: 'Priya Nair',
        showPhoto: true,
        photoUrl: 'javascript:alert(1)',
      },
      summary: { content: 'Backend engineer' },
      meta: { design: { templateId: 'modern' } },
    };
    const html = renderToStaticMarkup(
      React.createElement(ResumePrintable, { data: xssPayload, templateId: 'modern' })
    );
    assert.ok(!html.includes('javascript:alert(1)'));

    const navMod = await vite.ssrLoadModule('/src/components/career/CareerWorkspaceNav.jsx');
    const CareerWorkspaceNav = navMod.default;
    const navHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/career/jobs'] },
        React.createElement(CareerWorkspaceNav, { description: 'Track jobs cleanly' })
      )
    );
    assert.match(navHtml, /Job Tracker/);
    assert.match(navHtml, /aria-current="page"/);

    // Ensure key route modules resolve and compile without syntax/import errors
    const pages = [
      '/src/pages/WorkspaceBuilder.jsx',
      '/src/pages/career/JobTracker.jsx',
      '/src/pages/career/JobAssistance.jsx',
      '/src/pages/career/CareerProfile.jsx',
      '/src/pages/assessments/AssessmentRunner.jsx',
      '/src/pages/Plans.jsx',
    ];
    for (const p of pages) {
      const mod = await vite.ssrLoadModule(p);
      assert.equal(typeof mod.default, 'function', `${p} must export default component`);
    }
  } finally {
    await vite.close();
  }
});
