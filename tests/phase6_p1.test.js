import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getPreviewKind,
  isPreviewableDocument,
} from '../src/lib/career/careerHelpers.js';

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

test('careerHelpers preview detection distinguishes PDF, image, text/markdown vs DOCX and unsafe HTML/SVG', () => {
  assert.equal(getPreviewKind('application/pdf', 'cv.pdf'), 'pdf');
  assert.equal(getPreviewKind('', 'cv.pdf'), 'pdf');
  assert.equal(isPreviewableDocument('application/pdf', 'cv.pdf'), true);

  assert.equal(getPreviewKind('image/jpeg', 'photo.jpg'), 'image');
  assert.equal(getPreviewKind('image/png', 'cert.png'), 'image');
  assert.equal(getPreviewKind('image/webp', 'scan.webp'), 'image');

  assert.equal(getPreviewKind('text/plain', 'notes.txt'), 'text');
  assert.equal(getPreviewKind('text/markdown', 'README.md'), 'text');
  assert.equal(getPreviewKind('application/octet-stream', 'README.md'), 'text');

  // Non-previewable or unsafe formats
  assert.equal(
    getPreviewKind('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'resume.docx'),
    null
  );
  assert.equal(
    isPreviewableDocument('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'resume.docx'),
    false
  );
  assert.equal(isPreviewableDocument('', 'resume.docx'), false);
  assert.equal(isPreviewableDocument('text/html', 'xss.html'), false);
  assert.equal(isPreviewableDocument('image/svg+xml', 'xss.svg'), false);
});

test('apiImportResumeFile enforces authenticated Bearer token and retries after 401 token refresh', async () => {
  installBrowserGlobals();
  const { apiImportResumeFile } = await import('../src/lib/apiResume.js');
  const { STORAGE_KEYS, readJSON, writeJSON } = await import('../src/lib/storage.js');

  writeJSON(STORAGE_KEYS.auth, {
    token: 'expired-import-token',
    user: { id: 'u1', email: 'user@example.com' },
    rememberMe: true,
  });

  const calls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, method: init?.method, headers: init?.headers });
    if (url.endsWith('/auth/refresh')) {
      return new Response(
        JSON.stringify({ ok: true, token: 'rotated-import-token', user: { id: 'u1', email: 'user@example.com' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (init?.headers?.Authorization === 'Bearer expired-import-token') {
      return new Response(
        JSON.stringify({ ok: false, error: { code: 'TOKEN_EXPIRED', message: 'Expired' } }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({ ok: true, payload: { schemaVersion: 2, basics: { fullName: 'Imported User' } } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    const file = new Blob(['%PDF-1.4\n'], { type: 'application/pdf' });
    const res = await apiImportResumeFile({ file });
    assert.equal(res.ok, true);
    assert.equal(res.payload.basics.fullName, 'Imported User');
    assert.equal(calls.length, 3);
    assert.equal(calls[2].headers.Authorization, 'Bearer rotated-import-token');
    assert.equal(readJSON(STORAGE_KEYS.auth)?.token, 'rotated-import-token');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('apiFetchProtectedPreview passes auth token, refreshes on 401, extracts metadata, and propagates 415 error code', async () => {
  installBrowserGlobals();
  const { apiFetchProtectedPreview } = await import('../src/lib/apiCareer.js');
  const { STORAGE_KEYS, writeJSON } = await import('../src/lib/storage.js');

  writeJSON(STORAGE_KEYS.auth, {
    token: 'stale-preview-token',
    user: { id: 'u1', email: 'user@example.com' },
    rememberMe: true,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (url.endsWith('/auth/refresh')) {
      return new Response(
        JSON.stringify({ ok: true, token: 'fresh-preview-token', user: { id: 'u1', email: 'user@example.com' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (init?.headers?.Authorization === 'Bearer stale-preview-token') {
      return new Response(
        JSON.stringify({ ok: false, error: { code: 'TOKEN_EXPIRED', message: 'Expired' } }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('docx-doc')) {
      return new Response(
        JSON.stringify({ ok: false, error: { code: 'PREVIEW_UNSUPPORTED', message: 'Inline preview is not supported for DOCX.' } }),
        { status: 415, headers: { 'Content-Type': 'application/json' } }
      );
    }
    assert.equal(init?.headers?.Authorization, 'Bearer fresh-preview-token');
    return new Response('# Preview Markdown\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': 'inline; filename="notes.md"',
      },
    });
  };

  try {
    const preview = await apiFetchProtectedPreview('/career/documents/doc-1/preview', 'fallback.txt');
    assert.equal(preview.mimeType, 'text/markdown');
    assert.equal(preview.fileName, 'notes.md');
    assert.equal(await preview.blob.text(), '# Preview Markdown\n');

    await assert.rejects(
      () => apiFetchProtectedPreview('/career/documents/docx-doc/preview', 'resume.docx'),
      (err) => err.status === 415 && err.code === 'PREVIEW_UNSUPPORTED'
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('P1.1: apiFetchProtectedPreview rejects missing tokens, refreshes expired JWTs, clears suspended sessions, and ignores missing Content-Type', async () => {
  const { events } = installBrowserGlobals();
  const { apiFetchProtectedPreview } = await import('../src/lib/apiCareer.js');
  const { STORAGE_KEYS, readJSON, writeJSON } = await import('../src/lib/storage.js');

  // 1. Missing token fails immediately with 401 NO_TOKEN without issuing unauthenticated network fetch
  let fetchCalled = false;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response('{}', { status: 200 });
  };
  try {
    await assert.rejects(
      () => apiFetchProtectedPreview('/career/documents/doc-1/preview', 'doc.pdf'),
      (err) => err.status === 401 && err.code === 'NO_TOKEN'
    );
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = origFetch;
  }

  // 2. Expired JWT refreshes proactively before GET preview AND missing Content-Type returns '' (never guessed as PDF)
  const expiredPayload = Buffer.from(JSON.stringify({ id: 'u1', exp: Math.floor(Date.now() / 1000) - 60 })).toString('base64url');
  const expiredJwt = `eyJhbGciOiJIUzI1NiJ9.${expiredPayload}.sig`;
  writeJSON(STORAGE_KEYS.auth, { token: expiredJwt, user: { id: 'u1' } });

  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, authHeader: init?.headers?.Authorization });
    if (url.endsWith('/auth/refresh')) {
      return new Response(
        JSON.stringify({ ok: true, token: 'proactive-fresh-token', user: { id: 'u1' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('missing-ct')) {
      const r = new Response(new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e]), { status: 200 });
      r.headers.delete('content-type');
      return r;
    }
    return new Response(
      JSON.stringify({ ok: false, error: { code: 'ACCOUNT_SUSPENDED', message: 'Suspended' } }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    const missingCt = await apiFetchProtectedPreview('/career/documents/missing-ct/preview', 'fake.pdf');
    assert.equal(calls[0].url.endsWith('/auth/refresh'), true);
    assert.equal(calls[1].authHeader, 'Bearer proactive-fresh-token');
    // Server omitted Content-Type -> must remain '' and getPreviewKind('') must refuse rendering
    assert.equal(missingCt.mimeType, '');
    assert.equal(getPreviewKind(missingCt.mimeType), null);

    // 3. 403 ACCOUNT_SUSPENDED clears auth session and emits update event
    await assert.rejects(
      () => apiFetchProtectedPreview('/career/documents/doc-1/preview', 'doc.pdf'),
      (err) => err.status === 403 && err.code === 'ACCOUNT_SUSPENDED'
    );
    assert.equal(readJSON(STORAGE_KEYS.auth), null);
    assert.ok(events.includes('royal-auth-updated'));
  } finally {
    globalThis.fetch = origFetch;
  }
});
