import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { isValidEmail, isValidOptionalWebUrl } from '../src/lib/validators.js';
import { isCoarsePointerDevice } from '../src/lib/hooks/useTouchDevice.js';
import { blogPosts, searchPosts } from '../src/lib/content/blogData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('validators.isValidOptionalWebUrl validates optional web URLs safely', () => {
  assert.equal(isValidOptionalWebUrl(''), true);
  assert.equal(isValidOptionalWebUrl('   '), true);
  assert.equal(isValidOptionalWebUrl('https://linkedin.com/in/priyanair'), true);
  assert.equal(isValidOptionalWebUrl('http://localhost:5173'), true);
  assert.equal(isValidOptionalWebUrl('github.com/priyanair'), true);

  assert.equal(isValidOptionalWebUrl('javascript:alert(1)'), false);
  assert.equal(isValidOptionalWebUrl('data:text/html,<script>'), false);
  assert.equal(isValidOptionalWebUrl('ftp://files.example.com'), false);
  assert.equal(isValidOptionalWebUrl('not a domain'), false);
  assert.equal(isValidOptionalWebUrl('localhostonly'), false);
});

test('validators.isValidEmail rejects malformed addresses', () => {
  assert.equal(isValidEmail('priya@example.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidEmail(''), false);
});

test('isCoarsePointerDevice safely detects pointer capabilities across environments', () => {
  assert.equal(isCoarsePointerDevice(), false);

  const origWindow = globalThis.window;
  try {
    globalThis.window = {
      matchMedia: (q) => ({ matches: q === '(pointer: coarse)' }),
    };
    assert.equal(isCoarsePointerDevice(), true);

    globalThis.window = {
      matchMedia: () => ({ matches: false }),
    };
    assert.equal(isCoarsePointerDevice(), false);
  } finally {
    globalThis.window = origWindow;
  }
});

test('BlogIndex implementation exists and searchPosts filters catalog properly', () => {
  const blogIndexPath = path.join(rootDir, 'src/pages/blog/BlogIndex.jsx');
  const src = fs.readFileSync(blogIndexPath, 'utf8');
  assert.ok(src.length > 200, 'BlogIndex.jsx must be implemented');
  assert.match(src, /searchPosts/);
  assert.ok(blogPosts.length >= 4);
  assert.equal(searchPosts({ query: 'LinkedIn', category: '', tag: '' }).length, 1);
});

test('WorkspaceBuilder modular decomposition and sticky overflow-x-clip contract remain intact', () => {
  const wb = fs.readFileSync(path.join(rootDir, 'src/pages/WorkspaceBuilder.jsx'), 'utf8');
  assert.match(wb, /useDeferredValue/);
  assert.match(wb, /id:\s*'certifications'/);
  assert.match(wb, /WorkspaceToolbar/);
  assert.match(wb, /PreviewPane/);
  assert.match(wb, /CertificationsSection/);

  const css = fs.readFileSync(path.join(rootDir, 'src/index.css'), 'utf8');
  assert.match(css, /overflow-x:\s*clip/);

  const app = fs.readFileSync(path.join(rootDir, 'src/App.jsx'), 'utf8');
  assert.match(app, /overflow-x-clip/);
  assert.match(app, /MotionConfig reducedMotion="user"/);
});
