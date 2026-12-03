export const PROJECT_SYNC_CHANNEL_NAME = 'hachihi_project_sync_v1';

export interface CrossTabProjectSavedEvent {
  type: 'PROJECT_SAVED';
  projectId: string;
  projectName: string;
  writerTabId: string;
  savedRevision: number;
  lastSavedAt: string;
}

export interface CrossTabWriteConflictCheck {
  conflict: boolean;
  remoteRevision?: number;
  remoteSavedAt?: string;
  remoteWriterTabId?: string;
}

let cachedTabSessionId: string | null = null;

function generateTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `tab_${crypto.randomUUID()}`;
  }
  return `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getTabSessionId(): string {
  if (cachedTabSessionId) return cachedTabSessionId;
  try {
    if (typeof sessionStorage !== 'undefined') {
      const existing = sessionStorage.getItem('hachihi_tab_session_id');
      if (existing && existing.trim()) {
        cachedTabSessionId = existing.trim();
        return cachedTabSessionId;
      }
      const created = generateTabId();
      sessionStorage.setItem('hachihi_tab_session_id', created);
      cachedTabSessionId = created;
      return created;
    }
  } catch {
    // ignore private storage restrictions
  }
  cachedTabSessionId = generateTabId();
  return cachedTabSessionId;
}

/**
 * Pure conflict check used before committing an IndexedDB write.
 * Prevents an older tab from silently clobbering newer edits saved by another tab.
 */
export function detectCrossTabWriteConflict(
  existing:
    | {
        savedRevision?: number;
        lastWriterTabId?: string;
        lastSavedAt?: string;
      }
    | null
    | undefined,
  attempt: {
    writerTabId?: string;
    expectedRevision?: number;
    forceOverwrite?: boolean;
  }
): CrossTabWriteConflictCheck {
  if (!existing || attempt.forceOverwrite || !attempt.writerTabId) {
    return { conflict: false };
  }

  const remoteWriter = existing.lastWriterTabId;
  if (!remoteWriter || remoteWriter === attempt.writerTabId) {
    return { conflict: false };
  }

  const remoteRev = typeof existing.savedRevision === 'number' ? existing.savedRevision : 0;
  if (remoteRev <= 0) {
    return { conflict: false };
  }

  const expectedRev =
    typeof attempt.expectedRevision === 'number' && Number.isFinite(attempt.expectedRevision)
      ? attempt.expectedRevision
      : 0;

  if (remoteRev > expectedRev) {
    return {
      conflict: true,
      remoteRevision: remoteRev,
      remoteSavedAt: existing.lastSavedAt,
      remoteWriterTabId: remoteWriter
    };
  }

  return { conflict: false };
}

const inProcessQueues = new Map<string, Promise<unknown>>();

export async function acquireProjectWriteLock<T>(
  projectId: string,
  fn: () => Promise<T>
): Promise<T> {
  const safeId = projectId || 'default';
  const navLocks =
    typeof navigator !== 'undefined' &&
    navigator.locks &&
    typeof navigator.locks.request === 'function'
      ? navigator.locks
      : null;

  if (navLocks) {
    return navLocks.request(`hachihi_project_write_${safeId}`, async () => fn());
  }

  // Deterministic in-process serialization fallback (Node tests / browsers without Web Locks)
  const prev = inProcessQueues.get(safeId) || Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  inProcessQueues.set(safeId, next);
  try {
    return await next;
  } finally {
    if (inProcessQueues.get(safeId) === next) {
      inProcessQueues.delete(safeId);
    }
  }
}

export function broadcastProjectSaved(
  event: Omit<CrossTabProjectSavedEvent, 'type'>
): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(PROJECT_SYNC_CHANNEL_NAME);
    const payload: CrossTabProjectSavedEvent = {
      type: 'PROJECT_SAVED',
      ...event
    };
    channel.postMessage(payload);
    channel.close();
  } catch {
    // non-fatal when BroadcastChannel is restricted
  }
}

export function subscribeCrossTabProjectSaved(
  listener: (event: CrossTabProjectSavedEvent) => void
): () => void {
  if (typeof BroadcastChannel === 'undefined') {
    return () => {};
  }
  let channel: BroadcastChannel | null = null;
  try {
    channel = new BroadcastChannel(PROJECT_SYNC_CHANNEL_NAME);
    channel.onmessage = ev => {
      const data = ev?.data as Partial<CrossTabProjectSavedEvent> | null;
      if (
        data &&
        data.type === 'PROJECT_SAVED' &&
        typeof data.projectId === 'string' &&
        typeof data.writerTabId === 'string' &&
        typeof data.savedRevision === 'number'
      ) {
        listener(data as CrossTabProjectSavedEvent);
      }
    };
  } catch {
    return () => {};
  }

  return () => {
    try {
      channel?.close();
    } catch {
      // ignore
    }
  };
}
