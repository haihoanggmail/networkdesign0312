export type TrackAction = 'visit' | 'template' | 'save' | 'export';

export const TRACK_BATCH_SIZE = 5;
export const TRACK_FLUSH_INTERVAL_MS = 2_000;
export const TRACK_MAX_QUEUE_SIZE = 50;
const MAX_TRANSIENT_RETRIES = 2;
const SAVE_COALESCE_WINDOW_MS = 30_000;
const DUPLICATE_COALESCE_WINDOW_MS = 5_000;

const VALID_TRACK_ACTIONS = new Set<TrackAction>(['visit', 'template', 'save', 'export']);
const SESSION_STORAGE_KEY = 'hachihi_track_session_id';

export interface QueuedTrackEvent {
  visitId: string;
  sessionId: string;
  action: TrackAction;
  detail: string;
  device: string;
  language: string;
  resolution: string;
}

function generateId(prefix: string): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch {
    // fallback below
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

let cachedVisitId: string | null = null;
let cachedSessionId: string | null = null;
let hasTrackedVisit = false;
let pendingQueue: QueuedTrackEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let lifecycleListenersRegistered = false;
let transientRetryCount = 0;
const recentEventTimestamps = new Map<string, number>();

export function getVisitId(): string {
  if (!cachedVisitId) {
    cachedVisitId = generateId('v');
  }
  return cachedVisitId;
}

export function getOrCreateSessionId(): string {
  if (cachedSessionId) return cachedSessionId;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (existing && existing.trim()) {
        cachedSessionId = existing.trim().slice(0, 80);
        return cachedSessionId;
      }
      const created = generateId('s');
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
      cachedSessionId = created;
      return created;
    }
  } catch {
    // ignore private-mode / sandboxed storage errors
  }
  cachedSessionId = generateId('s');
  return cachedSessionId;
}

export function detectClientDevice(): string {
  if (typeof navigator === 'undefined') return 'Unknown';
  const ua = navigator.userAgent || '';

  let formFactor = 'Desktop';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    formFactor = 'Tablet';
  } else if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua)) {
    formFactor = 'Mobile';
  }

  let os = 'Other';
  if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\/|CriOS\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\/|FxiOS\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return `${formFactor} · ${os} · ${browser}`;
}

export function getClientLanguage(): string {
  if (typeof navigator === 'undefined') return 'vi';
  return (navigator.language || 'vi').slice(0, 32);
}

export function getClientResolution(): string {
  if (typeof window === 'undefined') return '';
  const w = window.screen?.width || window.innerWidth || 0;
  const h = window.screen?.height || window.innerHeight || 0;
  return w > 0 && h > 0 ? `${w}x${h}` : '';
}

function clearScheduledFlush(): void {
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
}

function scheduleBatchFlush(delayMs = TRACK_FLUSH_INTERVAL_MS): void {
  if (flushTimer !== null || pendingQueue.length === 0) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushTrackEvents();
  }, delayMs);
  if (typeof flushTimer === 'object' && flushTimer !== null && 'unref' in flushTimer) {
    (flushTimer as { unref?: () => void }).unref?.();
  }
}

function handleVisibilityChangeFlush(): void {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    void flushTrackEvents({ useBeacon: true });
  }
}

function handlePageHideFlush(): void {
  void flushTrackEvents({ useBeacon: true });
}

function ensureLifecycleFlushListeners(): void {
  if (lifecycleListenersRegistered || typeof window === 'undefined') return;
  if (typeof window.addEventListener !== 'function') return;
  lifecycleListenersRegistered = true;
  window.addEventListener('pagehide', handlePageHideFlush);
  window.addEventListener('beforeunload', handlePageHideFlush);
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', handleVisibilityChangeFlush);
  }
}

export function getPendingTrackQueueSize(): number {
  return pendingQueue.length;
}

export function resetVisitTrackerForTest(): void {
  hasTrackedVisit = false;
  cachedVisitId = null;
  cachedSessionId = null;
  pendingQueue = [];
  transientRetryCount = 0;
  recentEventTimestamps.clear();
  clearScheduledFlush();
  if (lifecycleListenersRegistered && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
    window.removeEventListener('pagehide', handlePageHideFlush);
    window.removeEventListener('beforeunload', handlePageHideFlush);
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', handleVisibilityChangeFlush);
    }
  }
  lifecycleListenersRegistered = false;
}

function isMeaningfulEvent(action: TrackAction, detail: string): boolean {
  if (!VALID_TRACK_ACTIONS.has(action)) return false;
  if ((action === 'template' || action === 'export') && !detail.trim()) {
    return false;
  }
  return true;
}

function shouldCoalesceRecentDuplicate(action: TrackAction, detail: string, nowMs: number): boolean {
  const key = `${action}:${detail}`;
  const lastMs = recentEventTimestamps.get(key);
  const windowMs = action === 'save' ? SAVE_COALESCE_WINDOW_MS : DUPLICATE_COALESCE_WINDOW_MS;
  if (typeof lastMs === 'number' && nowMs - lastMs < windowMs) {
    return true;
  }
  recentEventTimestamps.set(key, nowMs);
  if (recentEventTimestamps.size > 100) {
    for (const [k, ts] of recentEventTimestamps.entries()) {
      if (nowMs - ts >= SAVE_COALESCE_WINDOW_MS) {
        recentEventTimestamps.delete(k);
      }
    }
  }
  return false;
}

export async function flushTrackEvents(options?: { useBeacon?: boolean }): Promise<number> {
  clearScheduledFlush();
  if (pendingQueue.length === 0) return 0;

  const batch = pendingQueue.slice(0, 20);
  pendingQueue = pendingQueue.slice(batch.length);
  if (pendingQueue.length > 0) {
    scheduleBatchFlush();
  }

  const bodyJson = JSON.stringify({ events: batch });

  try {
    if (
      options?.useBeacon &&
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function' &&
      typeof Blob === 'function'
    ) {
      const sent = navigator.sendBeacon('/api/track', new Blob([bodyJson], { type: 'application/json' }));
      if (sent) {
        transientRetryCount = 0;
        return batch.length;
      }
    }

    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      return 0;
    }

    const res = await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyJson,
      keepalive: true
    });
    if (res && !res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    transientRetryCount = 0;
    return batch.length;
  } catch {
    // Re-queue failed batch for bounded retry unless caller is unloading or retry budget exhausted
    if (!options?.useBeacon && transientRetryCount < MAX_TRANSIENT_RETRIES) {
      transientRetryCount += 1;
      pendingQueue = [...batch, ...pendingQueue].slice(0, TRACK_MAX_QUEUE_SIZE);
      scheduleBatchFlush(TRACK_FLUSH_INTERVAL_MS * 2);
    }
    // Never surface tracking errors to users
    return 0;
  }
}

export function trackEvent(action: TrackAction, detail = ''): void {
  try {
    if (typeof window === 'undefined') return;
    const normalizedDetail = String(detail || '').trim().slice(0, 300);
    if (!isMeaningfulEvent(action, normalizedDetail)) return;
    if (shouldCoalesceRecentDuplicate(action, normalizedDetail, Date.now())) return;

    ensureLifecycleFlushListeners();

    const payload: QueuedTrackEvent = {
      visitId: getVisitId(),
      sessionId: getOrCreateSessionId(),
      action,
      detail: normalizedDetail,
      device: detectClientDevice(),
      language: getClientLanguage(),
      resolution: getClientResolution()
    };

    if (pendingQueue.length >= TRACK_MAX_QUEUE_SIZE) {
      pendingQueue.shift();
    }
    pendingQueue.push(payload);

    if (pendingQueue.length >= TRACK_BATCH_SIZE) {
      void flushTrackEvents();
    } else {
      scheduleBatchFlush();
    }
  } catch {
    // Ignore all tracking errors silently
  }
}

export function trackVisit(): void {
  if (hasTrackedVisit) return;
  hasTrackedVisit = true;
  const path =
    typeof window !== 'undefined' && window.location?.pathname ? window.location.pathname : '/';
  trackEvent('visit', path);
}

export function trackTemplate(detail: string): void {
  trackEvent('template', detail);
}

export function trackSave(detail = ''): void {
  trackEvent('save', detail);
}

export function trackExport(detail: string): void {
  trackEvent('export', detail);
}
