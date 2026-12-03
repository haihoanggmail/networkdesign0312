import type { ProjectState } from '../types/infrastructure';
import {
  RECOVERY_STORAGE_KEY,
  loadLatestValidRecoverySnapshot,
  safeLoadFromStorage,
  saveRecoverySnapshot,
  type RecoverySnapshotEnvelope
} from './projectStorage';
import { saveRecoverySnapshotOffThread } from './computeWorkerClient';

export const LOCAL_STORAGE_AUTOSAVE_INTERVAL_MS = 15_000;

export interface LocalAutoSaveCoordinatorOptions {
  intervalMs?: number;
  getProject: () => ProjectState;
  areEqual: (a: ProjectState, b: ProjectState) => boolean;
  canAutoSave?: () => boolean;
  saveOffThread?: (
    project: ProjectState,
    reason?: RecoverySnapshotEnvelope['reason']
  ) => Promise<{ ok: boolean; error?: string; skippedLocalStorageQuota?: boolean }>;
  saveSync?: (
    project: ProjectState,
    reason?: RecoverySnapshotEnvelope['reason']
  ) => { ok: boolean; error?: string; skippedLocalStorageQuota?: boolean };
  onSaved?: (project: ProjectState, savedAtIso: string) => void;
}

export interface LocalAutoSaveCoordinator {
  tick: (force?: boolean) => Promise<boolean>;
  flushSync: (reason?: RecoverySnapshotEnvelope['reason']) => boolean;
  markSnapshotSaved: (project: ProjectState) => void;
  resetBaseline: (project?: ProjectState | null) => void;
  getLastSavedProject: () => ProjectState | null;
  start: () => void;
  dispose: () => void;
}

/**
 * Periodically persists the active ProjectState into localStorage recovery snapshots
 * so edits survive sudden browser crashes even if IndexedDB writes are pending or blocked.
 */
export function createLocalAutoSaveCoordinator(
  options: LocalAutoSaveCoordinatorOptions
): LocalAutoSaveCoordinator {
  const intervalMs = Math.max(1_000, options.intervalMs ?? LOCAL_STORAGE_AUTOSAVE_INTERVAL_MS);
  const saveOffThread = options.saveOffThread ?? saveRecoverySnapshotOffThread;
  const saveSync = options.saveSync ?? saveRecoverySnapshot;

  let lastSavedProject: ProjectState | null = null;
  let timerId: ReturnType<typeof setInterval> | null = null;
  let inFlight = false;
  let disposed = false;

  const isDirtySinceLastLocalSave = (current: ProjectState): boolean => {
    if (!lastSavedProject) return true;
    return !options.areEqual(lastSavedProject, current);
  };

  const tick = async (force = false): Promise<boolean> => {
    if (disposed || inFlight) return false;
    if (options.canAutoSave && !options.canAutoSave()) return false;

    const snapshot = options.getProject();
    if (!force && !isDirtySinceLastLocalSave(snapshot)) {
      return false;
    }

    inFlight = true;
    try {
      const res = await saveOffThread(snapshot, 'autosave');
      if (disposed) return false;
      if (res.ok) {
        lastSavedProject = snapshot;
        options.onSaved?.(snapshot, new Date().toISOString());
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      inFlight = false;
    }
  };

  const flushSync = (reason: RecoverySnapshotEnvelope['reason'] = 'crash_guard'): boolean => {
    if (disposed) return false;
    if (options.canAutoSave && !options.canAutoSave()) return false;

    const snapshot = options.getProject();
    if (!isDirtySinceLastLocalSave(snapshot)) {
      return false;
    }

    try {
      const res = saveSync(snapshot, reason);
      if (res.ok) {
        lastSavedProject = snapshot;
        options.onSaved?.(snapshot, new Date().toISOString());
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const markSnapshotSaved = (project: ProjectState) => {
    lastSavedProject = project;
  };

  const resetBaseline = (project?: ProjectState | null) => {
    lastSavedProject = project ?? null;
  };

  const start = () => {
    if (disposed || timerId !== null) return;
    timerId = setInterval(() => {
      void tick(false);
    }, intervalMs);
  };

  const dispose = () => {
    disposed = true;
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  };

  return {
    tick,
    flushSync,
    markSnapshotSaved,
    resetBaseline,
    getLastSavedProject: () => lastSavedProject,
    start,
    dispose
  };
}

function parseIsoTimestampMs(value?: string): number {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Checks whether localStorage holds a checksum-verified crash-recovery snapshot
 * for the same project that is strictly newer than the copy loaded from IndexedDB.
 */
export function resolveNewerCrashRecoveryProject(
  idbProject: ProjectState,
  areEqual: (a: ProjectState, b: ProjectState) => boolean
): ProjectState | null {
  const candidates: ProjectState[] = [];

  const latestRing = loadLatestValidRecoverySnapshot();
  if (latestRing?.project) {
    candidates.push(latestRing.project);
  }

  const fromRecovery = safeLoadFromStorage(RECOVERY_STORAGE_KEY);
  if (fromRecovery) {
    candidates.push(fromRecovery);
  }

  const idbLatestMs = Math.max(
    parseIsoTimestampMs(idbProject.lastModified),
    parseIsoTimestampMs(idbProject.lastSavedAt)
  );

  let bestCandidate: ProjectState | null = null;
  let bestMs = idbLatestMs;

  for (const candidate of candidates) {
    if (!candidate || candidate.id !== idbProject.id) continue;
    const candidateMs = parseIsoTimestampMs(candidate.lastModified);
    if (candidateMs > bestMs && !areEqual(candidate, idbProject)) {
      bestMs = candidateMs;
      bestCandidate = candidate;
    }
  }

  return bestCandidate;
}
