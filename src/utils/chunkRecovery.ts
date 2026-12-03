const CHUNK_RELOAD_GUARD_KEY = 'hachihi_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadError(error: unknown): boolean {
  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
      ? `${error.name || ''} ${error.message || ''}`
      : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : '';

  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('loading chunk') ||
    lower.includes('loading css chunk') ||
    lower.includes('chunkloaderror') ||
    lower.includes('unable to preload css')
  );
}

/**
 * Triggers a single safe page reload when a stale code-split chunk fails to load
 * after a new deployment, guarded by a cooldown in sessionStorage to avoid reload loops.
 */
export function tryReloadOnceForStaleChunk(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  try {
    const rawLast = window.sessionStorage?.getItem(CHUNK_RELOAD_GUARD_KEY);
    const lastMs = rawLast ? Number(rawLast) : 0;
    const now = Date.now();
    if (Number.isFinite(lastMs) && lastMs > 0 && now - lastMs < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage?.setItem(CHUNK_RELOAD_GUARD_KEY, String(now));
  } catch {
    // Ignore sessionStorage restrictions; do not risk an unguarded reload loop
    return false;
  }

  window.location.reload();
  return true;
}
