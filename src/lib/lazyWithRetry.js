import { lazy } from 'react'

const RELOAD_STORAGE_KEY = 'resumepro:chunk-reload-ts'
const DEFAULT_RELOAD_COOLDOWN_MS = 30_000

const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /importing a module script failed/i,
  /error loading dynamically imported module/i,
  /loading chunk [\d]+ failed/i,
  /loading css chunk [\d]+ failed/i,
  /unable to preload css/i,
]

/**
 * Identifies browser dynamic-import / asset-chunk load failures (most commonly
 * caused by deployment version skew or stale cached index.html).
 *
 * @param {unknown} err
 * @returns {boolean}
 */
export function isChunkLoadError(err) {
  if (!err) return false
  const name = typeof err === 'object' ? String(/** @type {{ name?: unknown }} */ (err).name || '') : ''
  const message =
    typeof err === 'string'
      ? err
      : typeof err === 'object'
        ? String(/** @type {{ message?: unknown }} */ (err).message || '')
        : ''
  if (name === 'ChunkLoadError') return true
  return CHUNK_ERROR_PATTERNS.some((re) => re.test(message))
}

function getSafeStorage(storage) {
  if (storage) return storage
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null
  } catch {
    return null
  }
}

/**
 * Triggers a single reload when a chunk fails to load unless a reload already
 * occurred inside the cooldown window (preventing infinite reload loops).
 */
export function attemptChunkReloadOnce({
  storage,
  reload,
  now = Date.now(),
  cooldownMs = DEFAULT_RELOAD_COOLDOWN_MS,
  storageKey = RELOAD_STORAGE_KEY,
} = {}) {
  const store = getSafeStorage(storage)
  try {
    const prevRaw = store?.getItem?.(storageKey)
    const prevTs = prevRaw ? Number(prevRaw) : 0
    if (Number.isFinite(prevTs) && prevTs > 0 && now - prevTs < cooldownMs) {
      return false
    }
    store?.setItem?.(storageKey, String(now))
  } catch {
    // If sessionStorage is unavailable/blocked, avoid blind reload loops.
    return false
  }

  const doReload =
    typeof reload === 'function'
      ? reload
      : typeof window !== 'undefined' && window.location && typeof window.location.reload === 'function'
        ? () => window.location.reload()
        : null

  if (!doReload) return false
  doReload()
  return true
}

/**
 * Wraps a dynamic `import()` factory with safe one-time reload recovery on
 * stale chunk load failures. Rethrows the original error if reload already
 * ran recently or if the error is unrelated to chunk fetching.
 *
 * @template T
 * @param {() => Promise<T>} importer
 * @param {{ storage?: Storage | null, reload?: () => void, now?: () => number, cooldownMs?: number, reloadWaitMs?: number }} [options]
 * @returns {Promise<T>}
 */
export async function importWithRetry(importer, options = {}) {
  try {
    return await importer()
  } catch (err) {
    if (!isChunkLoadError(err)) {
      throw err
    }

    const reloaded = attemptChunkReloadOnce({
      storage: options.storage,
      reload: options.reload,
      now: typeof options.now === 'function' ? options.now() : Date.now(),
      cooldownMs: options.cooldownMs,
    })

    if (!reloaded) {
      throw err
    }

    const waitMs = options.reloadWaitMs ?? 2500
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs))
    }
    throw err
  }
}

/**
 * React.lazy wrapper with stale-deployment chunk error recovery.
 *
 * @template {import('react').ComponentType<any>} T
 * @param {() => Promise<{ default: T }>} importer
 */
export function lazyWithRetry(importer) {
  return lazy(() => importWithRetry(importer))
}
