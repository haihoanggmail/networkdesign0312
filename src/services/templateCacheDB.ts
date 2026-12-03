import { extractDeviceThumbnailsFromCatalogJson, type CatalogThumbnailMap } from '../data/deviceCatalog';
import { TEMPLATE_CATALOG_STAMP } from '../config/appInfo';

export const TEMPLATE_CATALOG_URL = '/templates/catalog.json';
export const TEMPLATE_CATALOG_CACHE_KEY = 'hachihi_template_catalog_cache_v1';
export const TEMPLATE_CATALOG_STAMP_KEY = 'hachihi_template_catalog_stamp_v1';

const TEMPLATE_IDB_NAME = 'hachihi_template_cache_db';
const TEMPLATE_IDB_VERSION = 1;
const STORE_CATALOG = 'catalog';
const STORE_PROJECTS = 'projects';
const CATALOG_RECORD_KEY = 'default_catalog';

interface CachedCatalogRecord {
  key: string;
  catalog: unknown;
  catalogStamp?: string;
  cachedAt: string;
}

interface CachedTemplateProjectRecord {
  url: string;
  version: string;
  project: unknown;
  cachedAt: string;
}

let inMemoryCatalog: { url: string; catalog: unknown; catalogStamp?: string } | null = null;
const inMemoryProjects = new Map<string, { version: string; project: unknown }>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function hasBrowserWindowStorage(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function openTemplateCacheDB(): Promise<IDBDatabase | null> {
  if (!hasIndexedDB()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>(resolve => {
    try {
      const req = indexedDB.open(TEMPLATE_IDB_NAME, TEMPLATE_IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CATALOG)) {
          db.createObjectStore(STORE_CATALOG, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          db.createObjectStore(STORE_PROJECTS, { keyPath: 'url' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            // ignore
          }
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

export interface ReadCachedCatalogOptions {
  allowStale?: boolean;
  expectedStamp?: string;
}

export async function readCachedCatalogRawFromIDB(
  catalogUrl: string = TEMPLATE_CATALOG_URL,
  options?: ReadCachedCatalogOptions
): Promise<unknown | null> {
  const expectedStamp = options?.expectedStamp ?? TEMPLATE_CATALOG_STAMP;
  const allowStale = Boolean(options?.allowStale);

  if (catalogUrl === TEMPLATE_CATALOG_URL && inMemoryCatalog?.url === catalogUrl) {
    if (allowStale || inMemoryCatalog.catalogStamp === expectedStamp) {
      return inMemoryCatalog.catalog;
    }
  }

  const db = await openTemplateCacheDB();
  if (db) {
    try {
      const record = await new Promise<CachedCatalogRecord | undefined>(resolve => {
        const tx = db.transaction(STORE_CATALOG, 'readonly');
        const req = tx.objectStore(STORE_CATALOG).get(`${CATALOG_RECORD_KEY}:${catalogUrl}`);
        req.onsuccess = () => resolve(req.result as CachedCatalogRecord | undefined);
        req.onerror = () => resolve(undefined);
      });
      if (record?.catalog) {
        const stampMatches = record.catalogStamp === expectedStamp;
        if (allowStale || stampMatches) {
          if (catalogUrl === TEMPLATE_CATALOG_URL && stampMatches) {
            inMemoryCatalog = {
              url: catalogUrl,
              catalog: record.catalog,
              catalogStamp: record.catalogStamp
            };
          }
          return record.catalog;
        }
      }
    } catch {
      // fall through to localStorage
    }
  }

  if (hasBrowserWindowStorage() && catalogUrl === TEMPLATE_CATALOG_URL) {
    try {
      const raw = window.localStorage.getItem(TEMPLATE_CATALOG_CACHE_KEY);
      if (raw) {
        const storedStamp = window.localStorage.getItem(TEMPLATE_CATALOG_STAMP_KEY) || undefined;
        const stampMatches = storedStamp === expectedStamp;
        if (allowStale || stampMatches) {
          const parsed = JSON.parse(raw) as unknown;
          if (stampMatches) {
            inMemoryCatalog = { url: catalogUrl, catalog: parsed, catalogStamp: storedStamp };
          }
          return parsed;
        }
      }
    } catch {
      // ignore invalid JSON
    }
  }

  return null;
}

export async function clearCachedTemplateProjectsInIDB(): Promise<void> {
  inMemoryProjects.clear();
  const db = await openTemplateCacheDB();
  if (db) {
    try {
      await new Promise<void>(resolve => {
        const tx = db.transaction(STORE_PROJECTS, 'readwrite');
        tx.objectStore(STORE_PROJECTS).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
    } catch {
      // ignore
    }
  }
}

export async function writeCachedCatalogToIDB(
  catalog: unknown,
  catalogUrl: string = TEMPLATE_CATALOG_URL,
  options?: { catalogStamp?: string; clearProjects?: boolean }
): Promise<void> {
  const stamp = options?.catalogStamp ?? TEMPLATE_CATALOG_STAMP;
  let shouldClearProjects = Boolean(options?.clearProjects);

  if (!shouldClearProjects && catalogUrl === TEMPLATE_CATALOG_URL) {
    if (inMemoryCatalog?.catalogStamp && inMemoryCatalog.catalogStamp !== stamp) {
      shouldClearProjects = true;
    } else if (hasBrowserWindowStorage()) {
      try {
        const prevStamp = window.localStorage.getItem(TEMPLATE_CATALOG_STAMP_KEY);
        if (prevStamp && prevStamp !== stamp) {
          shouldClearProjects = true;
        }
      } catch {
        // ignore
      }
    }
  }

  if (shouldClearProjects) {
    inMemoryProjects.clear();
  }

  if (hasIndexedDB() || hasBrowserWindowStorage()) {
    if (catalogUrl === TEMPLATE_CATALOG_URL) {
      inMemoryCatalog = { url: catalogUrl, catalog, catalogStamp: stamp };
    }
  }

  const db = await openTemplateCacheDB();
  if (db) {
    try {
      await new Promise<void>(resolve => {
        const stores = shouldClearProjects ? [STORE_CATALOG, STORE_PROJECTS] : [STORE_CATALOG];
        const tx = db.transaction(stores, 'readwrite');
        tx.objectStore(STORE_CATALOG).put({
          key: `${CATALOG_RECORD_KEY}:${catalogUrl}`,
          catalog,
          catalogStamp: stamp,
          cachedAt: new Date().toISOString()
        } satisfies CachedCatalogRecord);
        if (shouldClearProjects) {
          tx.objectStore(STORE_PROJECTS).clear();
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
    } catch {
      // non-fatal
    }
  }

  if (hasBrowserWindowStorage() && catalogUrl === TEMPLATE_CATALOG_URL) {
    try {
      window.localStorage.setItem(TEMPLATE_CATALOG_CACHE_KEY, JSON.stringify(catalog));
      window.localStorage.setItem(TEMPLATE_CATALOG_STAMP_KEY, stamp);
    } catch {
      // ignore storage quota errors
    }
  }
}

export async function readCachedTemplateProjectFromIDB(
  projectUrl: string,
  expectedVersion?: string
): Promise<unknown | null> {
  if (!projectUrl) return null;

  const mem = inMemoryProjects.get(projectUrl);
  if (mem && (!expectedVersion || mem.version === expectedVersion)) {
    return mem.project;
  }

  const db = await openTemplateCacheDB();
  if (db) {
    try {
      const record = await new Promise<CachedTemplateProjectRecord | undefined>(resolve => {
        const tx = db.transaction(STORE_PROJECTS, 'readonly');
        const req = tx.objectStore(STORE_PROJECTS).get(projectUrl);
        req.onsuccess = () => resolve(req.result as CachedTemplateProjectRecord | undefined);
        req.onerror = () => resolve(undefined);
      });
      if (record?.project && (!expectedVersion || record.version === expectedVersion)) {
        inMemoryProjects.set(projectUrl, { version: record.version, project: record.project });
        return record.project;
      }
    } catch {
      // ignore IDB read failures
    }
  }

  return null;
}

export async function writeCachedTemplateProjectToIDB(
  projectUrl: string,
  version: string,
  project: unknown
): Promise<void> {
  if (!projectUrl) return;
  if (hasIndexedDB() || hasBrowserWindowStorage()) {
    inMemoryProjects.set(projectUrl, { version, project });
  }

  const db = await openTemplateCacheDB();
  if (db) {
    try {
      await new Promise<void>(resolve => {
        const tx = db.transaction(STORE_PROJECTS, 'readwrite');
        tx.objectStore(STORE_PROJECTS).put({
          url: projectUrl,
          version,
          project,
          cachedAt: new Date().toISOString()
        } satisfies CachedTemplateProjectRecord);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
    } catch {
      // ignore IDB write failures
    }
  }
}

export async function invalidateTemplateCacheIDB(): Promise<void> {
  inMemoryCatalog = null;
  inMemoryProjects.clear();

  if (hasBrowserWindowStorage()) {
    try {
      window.localStorage.removeItem(TEMPLATE_CATALOG_CACHE_KEY);
      window.localStorage.removeItem(TEMPLATE_CATALOG_STAMP_KEY);
    } catch {
      // ignore
    }
  }

  const db = await openTemplateCacheDB();
  if (db) {
    try {
      await new Promise<void>(resolve => {
        const tx = db.transaction([STORE_CATALOG, STORE_PROJECTS], 'readwrite');
        tx.objectStore(STORE_CATALOG).clear();
        tx.objectStore(STORE_PROJECTS).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
    } catch {
      // ignore
    }
  }
}

export function resetTemplateCacheMemoryForTest(): void {
  inMemoryCatalog = null;
  inMemoryProjects.clear();
  dbPromise = null;
}

/**
 * Loads device thumbnail metadata from IndexedDB/localStorage cache first so repeated
 * mounts of LeftLibrary never re-fetch `/templates/catalog.json` when cached data exists.
 */
export async function getCatalogThumbnailsCacheFirst(
  catalogUrl: string = TEMPLATE_CATALOG_URL
): Promise<CatalogThumbnailMap> {
  const cached = await readCachedCatalogRawFromIDB(catalogUrl);
  if (cached) {
    return extractDeviceThumbnailsFromCatalogJson(cached);
  }

  if (typeof fetch !== 'function') {
    return {};
  }

  try {
    const resp = await fetch(catalogUrl, { headers: { Accept: 'application/json' } });
    if (!resp.ok) return {};
    const data: unknown = await resp.json();
    await writeCachedCatalogToIDB(data, catalogUrl);
    return extractDeviceThumbnailsFromCatalogJson(data);
  } catch {
    return {};
  }
}
