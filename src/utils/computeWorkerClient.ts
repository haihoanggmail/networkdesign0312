import { useEffect, useRef, useState } from 'react';
import type { ProjectState } from '../types/infrastructure';
import type { BatchCableRouteUpdate } from './cableRouting';
import type { AuditReport } from './engineeringValidator';
import type { BomFilterOptions, ProjectBomStats } from './bomAggregator';
import type { ParsedRouterTreeResult } from './excelTreeImporter';
import { loadActivePricingCatalog, loadBomPriceOverrides } from './bomPricingCatalog';
import { checkImportPayloadSize, MAX_EXCEL_FILE_BYTES } from './security';
import {
  commitPreparedRecoveryEnvelope,
  prepareRecoveryEnvelopePayload,
  type PreparedRecoveryEnvelopePayload,
  type RecoverySnapshotEnvelope
} from './projectStorage';
import type { ComputeWorkerRequest, ComputeWorkerResponse } from '../workers/infrastructureCompute.worker';

interface PendingRequest {
  resolve: (value: ComputeWorkerResponse) => void;
  reject: (reason?: unknown) => void;
  timerId: ReturnType<typeof setTimeout>;
}

const DEFAULT_WORKER_TIMEOUT_MS = 8000;
const EXCEL_WORKER_TIMEOUT_MS = 20000;

let sharedWorker: Worker | null = null;
let workerFailedToBoot = false;
let nextRequestId = 1;
const pendingRequests = new Map<number, PendingRequest>();

function getOrCreateComputeWorker(): Worker | null {
  if (workerFailedToBoot || typeof Worker === 'undefined') {
    return null;
  }
  if (sharedWorker) return sharedWorker;

  try {
    const w = new Worker(new URL('../workers/infrastructureCompute.worker.ts', import.meta.url), {
      type: 'module'
    });
    w.onmessage = (ev: MessageEvent<ComputeWorkerResponse>) => {
      const msg = ev.data;
      if (!msg || typeof msg.requestId !== 'number') return;
      const pending = pendingRequests.get(msg.requestId);
      if (!pending) return;
      clearTimeout(pending.timerId);
      pendingRequests.delete(msg.requestId);
      if (msg.ok) {
        pending.resolve(msg);
      } else {
        pending.reject(new Error(msg.error));
      }
    };
    w.onerror = () => {
      workerFailedToBoot = true;
      sharedWorker = null;
      for (const [reqId, pending] of pendingRequests.entries()) {
        clearTimeout(pending.timerId);
        pending.reject(new Error('Compute worker encountered a runtime error'));
        pendingRequests.delete(reqId);
      }
      try {
        w.terminate();
      } catch {
        // ignore termination error
      }
    };
    sharedWorker = w;
    return sharedWorker;
  } catch {
    workerFailedToBoot = true;
    return null;
  }
}

export function disposeComputeWorkerForTests(): void {
  if (sharedWorker) {
    try {
      sharedWorker.terminate();
    } catch {
      // ignore
    }
    sharedWorker = null;
  }
  for (const pending of pendingRequests.values()) {
    clearTimeout(pending.timerId);
  }
  pendingRequests.clear();
  workerFailedToBoot = false;
}

async function dispatchWorkerTask<T extends ComputeWorkerResponse>(
  buildPayload: (requestId: number) => ComputeWorkerRequest,
  fallbackCompute: () => T | Promise<T>,
  options?: { timeoutMs?: number; transferables?: Transferable[] }
): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_WORKER_TIMEOUT_MS;
  const worker = getOrCreateComputeWorker();
  if (!worker) {
    return fallbackCompute();
  }

  const requestId = nextRequestId++;
  try {
    const response = await new Promise<ComputeWorkerResponse>((resolve, reject) => {
      const timerId = setTimeout(() => {
        pendingRequests.delete(requestId);
        if (sharedWorker === worker) {
          sharedWorker = null;
        }
        try {
          worker.terminate();
        } catch {
          // ignore termination error
        }
        reject(new Error(`Compute worker timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      pendingRequests.set(requestId, { resolve, reject, timerId });

      try {
        const msg = buildPayload(requestId);
        if (options?.transferables?.length) {
          worker.postMessage(msg, options.transferables);
        } else {
          worker.postMessage(msg);
        }
      } catch (postErr) {
        clearTimeout(timerId);
        pendingRequests.delete(requestId);
        reject(postErr);
      }
    });
    return response as T;
  } catch {
    return fallbackCompute();
  }
}

export function createEmptyAuditReport(project?: ProjectState): AuditReport {
  return {
    issues: [],
    summary: {
      totalDevices: project ? Object.keys(project.assets || {}).length : 0,
      totalCables: project ? (project.cables || []).length : 0,
      totalPowerWatts: 0,
      estimatedCurrentAmps220V: 0,
      totalPoeWattsEstimate: 0,
      upsCapacityWatts: 0,
      estimatedUpsRuntimeMinutes: 0,
      errorCount: 0,
      warningCount: 0
    },
    powerDomains: [],
    checks: []
  };
}

export async function runEngineeringAuditOffThread(project: ProjectState): Promise<AuditReport> {
  const res = await dispatchWorkerTask<Extract<ComputeWorkerResponse, { type: 'RUN_AUDIT' }>>(
    requestId => ({ requestId, type: 'RUN_AUDIT', project }),
    async () => {
      const { runEngineeringAudit } = await import('./engineeringValidator');
      return {
        requestId: 0,
        ok: true,
        type: 'RUN_AUDIT',
        report: runEngineeringAudit(project)
      };
    }
  );
  return res.report;
}

export async function runBatchAutoRouteOffThread(project: ProjectState): Promise<BatchCableRouteUpdate[]> {
  const res = await dispatchWorkerTask<Extract<ComputeWorkerResponse, { type: 'AUTO_ROUTE_BATCH' }>>(
    requestId => ({ requestId, type: 'AUTO_ROUTE_BATCH', project }),
    async () => {
      const { computeBatchProjectCableRoutes } = await import('./cableRouting');
      return {
        requestId: 0,
        ok: true,
        type: 'AUTO_ROUTE_BATCH',
        updates: computeBatchProjectCableRoutes(project)
      };
    }
  );
  return res.updates;
}

export async function computeProjectBomStatsOffThread(
  project: ProjectState,
  options?: BomFilterOptions
): Promise<ProjectBomStats> {
  const resolvedOptions: BomFilterOptions = {
    ...options,
    priceOverrides: options?.priceOverrides ?? loadBomPriceOverrides(),
    pricingCatalog: options?.pricingCatalog ?? loadActivePricingCatalog()
  };
  const res = await dispatchWorkerTask<Extract<ComputeWorkerResponse, { type: 'COMPUTE_BOM_STATS' }>>(
    requestId => ({ requestId, type: 'COMPUTE_BOM_STATS', project, options: resolvedOptions }),
    async () => {
      const { computeProjectBomStats } = await import('./bomAggregator');
      return {
        requestId: 0,
        ok: true,
        type: 'COMPUTE_BOM_STATS',
        stats: computeProjectBomStats(project, resolvedOptions)
      };
    }
  );
  return res.stats;
}

export async function parseRouterTreeExcelOffThread(file: File): Promise<ParsedRouterTreeResult> {
  const sizeCheck = checkImportPayloadSize(file, MAX_EXCEL_FILE_BYTES, file.name || 'tệp Excel');
  if (!sizeCheck.ok) {
    throw new Error(sizeCheck.error);
  }
  const lower = file.name.toLowerCase();
  const isText =
    lower.endsWith('.csv') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.tsv') ||
    file.type === 'text/csv';

  if (isText) {
    const text = await file.text();
    const res = await dispatchWorkerTask<Extract<ComputeWorkerResponse, { type: 'PARSE_EXCEL_TREE' }>>(
      requestId => ({ requestId, type: 'PARSE_EXCEL_TREE', payload: text, fileName: file.name }),
      async () => {
        const { parseRouterTreeExcelPayload } = await import('./excelTreeImporter');
        return {
          requestId: 0,
          ok: true,
          type: 'PARSE_EXCEL_TREE',
          result: await parseRouterTreeExcelPayload(text, file.name)
        };
      },
      { timeoutMs: EXCEL_WORKER_TIMEOUT_MS }
    );
    return res.result;
  }

  const buffer = await file.arrayBuffer();
  const fallbackBuffer = buffer.slice(0);
  const res = await dispatchWorkerTask<Extract<ComputeWorkerResponse, { type: 'PARSE_EXCEL_TREE' }>>(
    requestId => ({ requestId, type: 'PARSE_EXCEL_TREE', payload: buffer, fileName: file.name }),
    async () => {
      const { parseRouterTreeExcelPayload } = await import('./excelTreeImporter');
      return {
        requestId: 0,
        ok: true,
        type: 'PARSE_EXCEL_TREE',
        result: await parseRouterTreeExcelPayload(fallbackBuffer, file.name)
      };
    },
    { timeoutMs: EXCEL_WORKER_TIMEOUT_MS, transferables: [buffer] }
  );
  return res.result;
}

export async function prepareRecoveryEnvelopeOffThread(
  project: ProjectState,
  reason: RecoverySnapshotEnvelope['reason'] = 'autosave'
): Promise<{ ok: true; payload: PreparedRecoveryEnvelopePayload } | { ok: false; error: string }> {
  try {
    const res = await dispatchWorkerTask<Extract<ComputeWorkerResponse, { type: 'PREPARE_RECOVERY_ENVELOPE' }>>(
      requestId => ({ requestId, type: 'PREPARE_RECOVERY_ENVELOPE', project, reason }),
      () => {
        const prepared = prepareRecoveryEnvelopePayload(project, reason);
        if (!prepared.ok) {
          throw new Error(prepared.error);
        }
        return {
          requestId: 0,
          ok: true,
          type: 'PREPARE_RECOVERY_ENVELOPE',
          payload: prepared.payload
        };
      }
    );
    return { ok: true, payload: res.payload };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}

let recoverySequence = 0;

export async function saveRecoverySnapshotOffThread(
  project: ProjectState,
  reason: RecoverySnapshotEnvelope['reason'] = 'autosave'
): Promise<
  | { ok: true; envelope: RecoverySnapshotEnvelope; skippedLocalStorageQuota?: boolean; superseded?: boolean }
  | { ok: false; error: string }
> {
  const seq = ++recoverySequence;
  const prepared = await prepareRecoveryEnvelopeOffThread(project, reason);
  if (!prepared.ok) {
    return prepared;
  }
  if (seq !== recoverySequence) {
    return { ok: true, envelope: prepared.payload.envelope, superseded: true };
  }
  return commitPreparedRecoveryEnvelope(
    prepared.payload.envelope,
    prepared.payload.serializedPrimary
  );
}

/**
 * Debounced non-blocking hook running engineering validation on the Web Worker
 * so interactive node dragging, first paint, and canvas panning stay smooth at 60 FPS.
 */
export function useAsyncEngineeringAudit(project: ProjectState, debounceMs = 140): AuditReport {
  const [report, setReport] = useState<AuditReport>(() => createEmptyAuditReport(project));
  const latestSeqRef = useRef(0);
  const firstMountRef = useRef(true);

  useEffect(() => {
    const seq = ++latestSeqRef.current;
    let cancelled = false;
    const delay = firstMountRef.current ? 0 : debounceMs;
    firstMountRef.current = false;

    const timer = window.setTimeout(() => {
      void runEngineeringAuditOffThread(project).then(nextReport => {
        if (!cancelled && seq === latestSeqRef.current) {
          setReport(nextReport);
        }
      });
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [project, debounceMs]);

  return report;
}

export function useAsyncProjectBomStats(
  project: ProjectState,
  options?: BomFilterOptions,
  debounceMs = 90,
  enabled = true
): { stats: ProjectBomStats | null; isComputing: boolean } {
  const [stats, setStats] = useState<ProjectBomStats | null>(null);
  const [isComputing, setIsComputing] = useState<boolean>(false);
  const seqRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const seq = ++seqRef.current;
    let cancelled = false;
    setIsComputing(true);

    const timer = window.setTimeout(() => {
      void computeProjectBomStatsOffThread(project, options)
        .then(next => {
          if (!cancelled && seq === seqRef.current) {
            setStats(next);
            setIsComputing(false);
          }
        })
        .catch(() => {
          if (!cancelled && seq === seqRef.current) {
            setIsComputing(false);
          }
        });
    }, debounceMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [project, options, debounceMs, enabled]);

  return { stats, isComputing };
}
