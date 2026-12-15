import test from 'node:test'
import assert from 'node:assert/strict'
import { isChunkLoadError, importWithRetry, attemptChunkReloadOnce } from '../src/lib/lazyWithRetry.js'

function createMemoryStorage() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)) },
  }
}

test('isChunkLoadError accurately detects dynamic module and chunk load errors', () => {
  assert.equal(
    isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://resume-pro1.vercel.app/assets/Profile-CbuVbrML.js')),
    true,
  )
  assert.equal(isChunkLoadError(new Error('Importing a module script failed.')), true)
  assert.equal(isChunkLoadError(new Error('error loading dynamically imported module')), true)
  assert.equal(isChunkLoadError(new Error('Regular runtime component error')), false)
})

test('importWithRetry triggers at most one reload within cooldown and never hides repeated errors', async () => {
  const storage = createMemoryStorage()
  let reloads = 0
  const reload = () => { reloads += 1 }
  const chunkErr = new TypeError('Failed to fetch dynamically imported module: https://resume-pro1.vercel.app/assets/Profile-CbuVbrML.js')

  // First failure triggers reload once
  await assert.rejects(
    () =>
      importWithRetry(
        async () => { throw chunkErr },
        { storage, reload, now: () => 10_000, cooldownMs: 30_000, reloadWaitMs: 0 },
      ),
    /Failed to fetch dynamically imported module/,
  )
  assert.equal(reloads, 1)

  // Second failure inside cooldown does NOT reload again and surfaces error directly
  await assert.rejects(
    () =>
      importWithRetry(
        async () => { throw chunkErr },
        { storage, reload, now: () => 20_000, cooldownMs: 30_000, reloadWaitMs: 0 },
      ),
    /Failed to fetch dynamically imported module/,
  )
  assert.equal(reloads, 1)

  // Unrelated non-chunk errors rethrow immediately without reload even outside cooldown
  await assert.rejects(
    () =>
      importWithRetry(
        async () => { throw new Error('Syntax or runtime bug') },
        { storage, reload, now: () => 100_000, cooldownMs: 30_000, reloadWaitMs: 0 },
      ),
    /Syntax or runtime bug/,
  )
  assert.equal(reloads, 1)
})

test('attemptChunkReloadOnce permits reload again after cooldown expires', () => {
  const storage = createMemoryStorage()
  let reloads = 0
  const reload = () => { reloads += 1 }

  assert.equal(attemptChunkReloadOnce({ storage, reload, now: 1_000, cooldownMs: 30_000 }), true)
  assert.equal(attemptChunkReloadOnce({ storage, reload, now: 10_000, cooldownMs: 30_000 }), false)
  assert.equal(attemptChunkReloadOnce({ storage, reload, now: 35_000, cooldownMs: 30_000 }), true)
  assert.equal(reloads, 2)
})
