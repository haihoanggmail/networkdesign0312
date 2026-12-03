declare const __VIEWER_3D_RUNTIME_HASH__: string | undefined;

export const VIEWER_3D_RUNTIME_ASSET_PATH = '/assets/viewer-3d-runtime.js';
export const VIEWER_3D_RUNTIME_HASH: string =
  typeof __VIEWER_3D_RUNTIME_HASH__ !== 'undefined' && __VIEWER_3D_RUNTIME_HASH__
    ? __VIEWER_3D_RUNTIME_HASH__
    : 'dev';

let cachedRuntimePromise: Promise<string> | null = null;

export function isHashedViewer3DRuntimeVersion(hash: string = VIEWER_3D_RUNTIME_HASH): boolean {
  return /^[a-f0-9]{6,32}$/i.test((hash || '').trim());
}

function getNormalizedBaseUrl(): string {
  const metaEnv = (import.meta as unknown as { env?: { BASE_URL?: string } }).env;
  const base = typeof metaEnv?.BASE_URL === 'string' && metaEnv.BASE_URL ? metaEnv.BASE_URL : '/';
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

export function resolveViewer3DRuntimeFallbackUrl(hash: string = VIEWER_3D_RUNTIME_HASH): string {
  const normalizedBase = getNormalizedBaseUrl();
  return `${normalizedBase}${VIEWER_3D_RUNTIME_ASSET_PATH}?v=${encodeURIComponent(hash)}`;
}

export function resolveViewer3DRuntimeUrl(hash: string = VIEWER_3D_RUNTIME_HASH): string {
  const normalizedBase = getNormalizedBaseUrl();
  if (isHashedViewer3DRuntimeVersion(hash)) {
    return `${normalizedBase}/assets/viewer-3d-runtime.${encodeURIComponent(hash.trim())}.js`;
  }
  return resolveViewer3DRuntimeFallbackUrl(hash);
}

async function fetchValidRuntimeScript(url: string): Promise<string | null> {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (!res.ok) {
    return null;
  }
  const text = await res.text();
  if (!text || !text.includes('HachihiViewer3D')) {
    return null;
  }
  return text;
}

async function fetchViewerRuntimeInternal(): Promise<string> {
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    const primaryUrl = resolveViewer3DRuntimeUrl();
    const fallbackUrl = resolveViewer3DRuntimeFallbackUrl();

    const primaryText = await fetchValidRuntimeScript(primaryUrl);
    if (primaryText) {
      return primaryText;
    }

    if (fallbackUrl !== primaryUrl) {
      const fallbackText = await fetchValidRuntimeScript(fallbackUrl);
      if (fallbackText) {
        return fallbackText;
      }
    }

    const probe = await fetch(primaryUrl, { credentials: 'same-origin' });
    if (!probe.ok) {
      throw new Error(`Không thể tải offline 3D viewer runtime (${probe.status}).`);
    }
    throw new Error('Tệp 3D viewer runtime không hợp lệ.');
  }

  // Node / SSR / unit-test runtime fallback reading directly from public/assets
  if (typeof process !== 'undefined' && process.versions?.node) {
    const nodeFs = 'node:fs/promises';
    const nodePath = 'node:path';
    const fs = await import(/* @vite-ignore */ nodeFs);
    const path = await import(/* @vite-ignore */ nodePath);
    const filePath = path.resolve(process.cwd(), 'public/assets/viewer-3d-runtime.js');
    return fs.readFile(filePath, 'utf8');
  }

  throw new Error('Môi trường hiện tại không hỗ trợ tải offline 3D viewer runtime.');
}

/**
 * Lazily loads the offline Three.js HTML viewer runtime from the static public asset
 * (`/assets/viewer-3d-runtime.js`), keeping the 817 KB runtime completely out of
 * Vite's initial application bundle and TypeScript compilation graph.
 */
export function loadViewer3DRuntimeJs(): Promise<string> {
  if (!cachedRuntimePromise) {
    cachedRuntimePromise = fetchViewerRuntimeInternal().catch(err => {
      cachedRuntimePromise = null;
      throw err;
    });
  }
  return cachedRuntimePromise;
}

export function resetViewer3DRuntimeCacheForTests(): void {
  cachedRuntimePromise = null;
}
