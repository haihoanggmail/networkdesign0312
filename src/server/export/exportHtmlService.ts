import { ExportService } from '../../services/export/exportService';
import type { ExportHtmlViewerConfig } from '../../services/export/exportTypes';
import { migrateAndValidateProject } from '../../utils/projectStorage';
import type { ProjectState } from '../../types/infrastructure';
import { mapGoogleError, withRetry } from '../google/googleErrorHandler';
import type { RetryOptions } from '../google/googleErrorHandler';
import { buildDownloadFilename, buildHtmlDriveFilename, buildJsonDriveFilename } from './exportHtmlFilename';
import { computeIdempotencyScope } from './exportHtmlIdempotency';
import { assertFloorScopeExists } from './exportHtmlValidator';
import { ExportApiError } from './exportHtmlTypes';
import type {
  ApiLogRecord,
  ExportApiConfig,
  ExportDriveStorage,
  ExportHtmlRequestInput,
  ExportHtmlSuccess,
  ExportLogStorage,
  ExportManifest,
  ManifestStatus,
  StoredManifest
} from './exportHtmlTypes';

export interface ExportHtmlDeps {
  drive: ExportDriveStorage;
  sheets: ExportLogStorage;
  config: ExportApiConfig;
  /** Mặc định: ExportService.generateHtmlViewerString — điểm tích hợp chính thức (mục 2.2). */
  generateHtml?: (project: ProjectState, options: ExportHtmlViewerConfig) => Promise<string>;
  now?: () => Date;
  retry?: RetryOptions;
}

const LEASE_GRACE_MS = 30_000;

function defaultGenerateHtml(project: ProjectState, options: ExportHtmlViewerConfig): Promise<string> {
  return ExportService.generateHtmlViewerString(project, options);
}

function leaseValid(m: ExportManifest, timeoutMs: number, nowMs: number): boolean {
  const updated = Date.parse(m.updatedAt);
  return Number.isFinite(updated) && nowMs - updated < timeoutMs + LEASE_GRACE_MS;
}

function looksLikeHtml(html: string): boolean {
  return /^\s*<!doctype html/i.test(html) && /<\/html>\s*$/i.test(html);
}

export function buildLogRecord(
  base: {
    requestId: string;
    clientId: string;
    idempotencyKey?: string;
    projectId?: string;
    projectName?: string;
    options: ExportManifest['options'];
    metadata?: ExportManifest['metadata'];
    payloadSizeBytes: number;
    jsonFilename?: string;
    jsonFileId?: string;
    htmlFilename?: string;
    htmlFileId?: string;
    htmlSizeBytes?: number;
    retryCount: number;
    apiVersion: string;
    exporterVersion: string;
  },
  status: string,
  logSync: string,
  durationMs: number,
  now: Date,
  error?: { code: string; message: string }
): ApiLogRecord {
  return {
    timestamp: now.toISOString(),
    request_id: base.requestId,
    idempotency_key: base.idempotencyKey ?? '',
    client_id: base.clientId,
    project_id: base.projectId ?? '',
    project_name: base.projectName ?? '',
    requested_by: base.metadata?.requestedBy ?? '',
    source: base.metadata?.source ?? '',
    json_filename: base.jsonFilename ?? '',
    json_drive_file_id: base.jsonFileId ?? '',
    html_filename: base.htmlFilename ?? '',
    html_drive_file_id: base.htmlFileId ?? '',
    html_scope: base.options.contentScope,
    background_3d: base.options.background3D,
    floor_scope: base.options.floorScope,
    payload_size_bytes: base.payloadSizeBytes,
    html_size_bytes: base.htmlSizeBytes ?? '',
    duration_ms: durationMs,
    status,
    error_code: error?.code ?? '',
    error_message: error?.message ?? '',
    exporter_version: base.exporterVersion,
    api_version: base.apiVersion,
    retry_count: base.retryCount,
    log_sync_status: logSync
  };
}

/**
 * Điều phối toàn bộ luồng 5.2: idempotency -> validate -> export -> Drive (JSON, HTML) -> Sheets.
 * Mọi lỗi lưu trữ được map sang ExportApiError; file đã lên Drive không bao giờ bị xóa.
 */
export async function runExportHtml(input: ExportHtmlRequestInput, deps: ExportHtmlDeps): Promise<ExportHtmlSuccess> {
  const { drive, sheets, config } = deps;
  const now = () => deps.now?.() ?? new Date();
  const generateHtml = deps.generateHtml ?? defaultGenerateHtml;
  const timings = { exportMs: 0, driveMs: 0, sheetsMs: 0 };
  const elapsed = () => Date.now() - input.startedAtMs;

  const scope = input.idempotencyKey
    ? computeIdempotencyScope(input.client.clientId, input.idempotencyKey)
    : undefined;

  let requestId = input.requestId;
  let stored: StoredManifest | null = null;

  // ---- 1. Idempotency ----
  if (scope) {
    let candidates: StoredManifest[];
    try {
      const t0 = Date.now();
      candidates = await drive.findManifestsByIdempotencyScope(scope);
      timings.driveMs += Date.now() - t0;
    } catch (err) {
      throw mapGoogleError(err);
    }
    const existing = candidates[0] ?? null;
    if (existing) {
      const m = existing.manifest;
      if (m.payloadHash !== input.payloadHash) {
        throw new ExportApiError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'Idempotency-Key này đã được dùng với một payload khác.',
          [`request_id gốc: ${m.requestId}`]
        );
      }
      if (m.status === 'COMPLETED' && m.htmlFileId && m.jsonFileId && m.sheetsLogged) {
        try {
          const html = await drive.downloadFile(m.htmlFileId);
          return {
            requestId: m.requestId,
            html,
            filename: buildDownloadFilename(m.projectName, m.options.contentScope),
            htmlDriveFileId: m.htmlFileId,
            jsonDriveFileId: m.jsonFileId,
            durationMs: elapsed(),
            replayed: true,
            warningsCount: 0,
            timings
          };
        } catch (err) {
          throw mapGoogleError(err);
        }
      }
      if (m.status === 'IN_PROGRESS' && leaseValid(m, config.timeoutMs, now().getTime())) {
        throw new ExportApiError(
          409,
          'REQUEST_IN_PROGRESS',
          'Request với Idempotency-Key này đang được xử lý.',
          [`request_id: ${m.requestId}`],
          5
        );
      }
      stored = existing;
      requestId = m.requestId;
    }
  }

  // ---- 2. Kiểm tra & chuẩn hóa dự án (không lưu kết quả migrate thay JSON gốc) ----
  const migrated = migrateAndValidateProject(input.project);
  if (!migrated.ok) {
    throw new ExportApiError(422, 'INVALID_PROJECT', 'Dữ liệu dự án không hợp lệ.', [migrated.error]);
  }
  const normalizedProject = migrated.project;
  assertFloorScopeExists(input.options.floorScope, normalizedProject);

  const projectId = String(normalizedProject.id ?? '');
  const projectName = String(normalizedProject.name ?? '');
  const jsonFilename = buildJsonDriveFilename(requestId);
  const htmlFilename = buildHtmlDriveFilename(requestId, projectName, input.options.contentScope);

  const logBase = () => ({
    requestId,
    clientId: input.client.clientId,
    idempotencyKey: input.idempotencyKey,
    projectId,
    projectName,
    options: input.options,
    metadata: input.metadata,
    payloadSizeBytes: input.payloadSizeBytes,
    retryCount: manifest.retryCount,
    apiVersion: config.apiVersion,
    exporterVersion: config.exporterVersion
  });

  // ---- 3. Manifest ----
  const createdAt = now().toISOString();
  const manifest: ExportManifest = stored
    ? {
        ...stored.manifest,
        status: 'IN_PROGRESS',
        retryCount: stored.manifest.retryCount + 1,
        errorCode: undefined,
        updatedAt: createdAt
      }
    : {
        requestId,
        clientId: input.client.clientId,
        idempotencyScope: scope,
        payloadHash: input.payloadHash,
        status: 'IN_PROGRESS',
        sheetsLogged: false,
        retryCount: 0,
        projectId,
        projectName,
        options: input.options,
        metadata: input.metadata,
        payloadSizeBytes: input.payloadSizeBytes,
        createdAt,
        updatedAt: createdAt
      };
  let manifestFileId: string;

  try {
    const t0 = Date.now();
    if (stored) {
      await drive.updateManifest(stored.fileId, manifest);
      manifestFileId = stored.fileId;
    } else {
      const created = await drive.createManifest(manifest);
      manifestFileId = created.fileId;
      if (scope) {
        // Chống xử lý đồng thời: Drive không có unique constraint nên chọn "người thắng" là manifest cũ nhất.
        const all = await drive.findManifestsByIdempotencyScope(scope);
        if (all[0] && all[0].fileId !== created.fileId) {
          await drive.deleteManifest(created.fileId).catch(() => undefined);
          throw new ExportApiError(
            409,
            'REQUEST_IN_PROGRESS',
            'Request với Idempotency-Key này đang được xử lý.',
            [`request_id: ${all[0].manifest.requestId}`],
            5
          );
        }
      }
    }
    timings.driveMs += Date.now() - t0;
  } catch (err) {
    throw mapGoogleError(err);
  }

  const setManifest = async (status: ManifestStatus, patch: Partial<ExportManifest> = {}) => {
    Object.assign(manifest, patch, { status, updatedAt: now().toISOString() });
    await drive.updateManifest(manifestFileId, manifest);
  };

  /** Ghi log best-effort (1 lần, không retry dài) cho các nhánh lỗi; không bao giờ ném lỗi. */
  const logBestEffort = async (status: string, code: string, message: string): Promise<boolean> => {
    try {
      await sheets.appendLog(
        buildLogRecord(
          {
            ...logBase(),
            jsonFilename: manifest.jsonFilename,
            jsonFileId: manifest.jsonFileId,
            htmlFilename: manifest.htmlFilename,
            htmlFileId: manifest.htmlFileId,
            htmlSizeBytes: manifest.htmlSizeBytes
          },
          status,
          'SYNCED',
          elapsed(),
          now(),
          { code, message }
        )
      );
      return true;
    } catch {
      return false;
    }
  };

  const failWith = async (status: ManifestStatus, error: ExportApiError): Promise<never> => {
    await setManifest(status, { errorCode: error.code }).catch(() => undefined);
    error.logged = await logBestEffort(status, error.code, error.message);
    throw error;
  };

  // ---- 4. Tìm file đã upload từ lần xử lý trước (retry không tạo file trùng) ----
  let existingJson: { id: string } | undefined;
  let existingHtml: { id: string } | undefined;
  if (stored) {
    try {
      const t0 = Date.now();
      const files = await drive.findByRequestId(requestId);
      timings.driveMs += Date.now() - t0;
      existingJson = files.find(f => f.appProperties?.fileRole === 'source_json');
      existingHtml = files.find(f => f.appProperties?.fileRole === 'exported_html');
    } catch (err) {
      return failWith('FAILED', mapGoogleError(err));
    }
  }

  // ---- 5. Xuất HTML bằng exporter hiện tại ----
  let html: string;
  if (existingHtml) {
    try {
      html = await drive.downloadFile(existingHtml.id);
    } catch (err) {
      return failWith('PARTIAL_STORAGE', mapGoogleError(err));
    }
  } else {
    const t0 = Date.now();
    try {
      html = await generateHtml(normalizedProject, {
        contentScope: input.options.contentScope,
        background3D: input.options.background3D,
        floorScope: input.options.floorScope
      });
    } catch {
      return failWith('FAILED', new ExportApiError(500, 'EXPORT_FAILED', 'Không thể tạo HTML Viewer từ dự án này.'));
    }
    timings.exportMs = Date.now() - t0;
  }
  const htmlBytes = Buffer.byteLength(html, 'utf8');
  if (!html || !looksLikeHtml(html)) {
    return failWith('FAILED', new ExportApiError(500, 'EXPORT_FAILED', 'Bộ xuất HTML trả về nội dung không hợp lệ.'));
  }
  if (htmlBytes > config.maxHtmlBytes) {
    return failWith(
      'FAILED',
      new ExportApiError(500, 'EXPORT_FAILED', 'HTML sinh ra vượt giới hạn dung lượng cho phép.', [
        `html_size_bytes: ${htmlBytes}`
      ])
    );
  }
  manifest.htmlSizeBytes = htmlBytes;

  // ---- 6. Upload JSON gốc rồi HTML lên Drive ----
  const jsonContent = input.rawJsonText ?? JSON.stringify(input.originalRequest, null, 2);
  const common = {
    requestId,
    projectId,
    apiVersion: config.apiVersion,
    exporterVersion: config.exporterVersion
  };

  try {
    const t0 = Date.now();
    if (existingJson) {
      manifest.jsonFileId = existingJson.id;
    } else {
      const f = await drive.uploadJson({ ...common, filename: jsonFilename, content: jsonContent });
      manifest.jsonFileId = f.id;
    }
    manifest.jsonFilename = jsonFilename;
    timings.driveMs += Date.now() - t0;
  } catch (err) {
    return failWith('FAILED', mapGoogleError(err));
  }

  try {
    const t0 = Date.now();
    if (existingHtml) {
      manifest.htmlFileId = existingHtml.id;
    } else {
      const f = await drive.uploadHtml({ ...common, filename: htmlFilename, content: html });
      manifest.htmlFileId = f.id;
    }
    manifest.htmlFilename = htmlFilename;
    timings.driveMs += Date.now() - t0;
  } catch (err) {
    // Trường hợp B: giữ JSON trên Drive, cho phép retry cùng Idempotency-Key.
    return failWith('PARTIAL_STORAGE', mapGoogleError(err));
  }

  // ---- 7. Ghi nhật ký Google Sheets ----
  const t0 = Date.now();
  try {
    const record = buildLogRecord(
      {
        ...logBase(),
        jsonFilename: manifest.jsonFilename,
        jsonFileId: manifest.jsonFileId,
        htmlFilename: manifest.htmlFilename,
        htmlFileId: manifest.htmlFileId,
        htmlSizeBytes: htmlBytes
      },
      'COMPLETED',
      'SYNCED',
      elapsed(),
      now()
    );
    await withRetry(() => sheets.appendLog(record), deps.retry);
  } catch {
    timings.sheetsMs = Date.now() - t0;
    // Trường hợp C: file đã an toàn trên Drive; ghi nhớ để retry chỉ cần ghi lại log.
    await setManifest('PENDING_LOG', { errorCode: 'STORAGE_UNAVAILABLE' }).catch(() => undefined);
    const err = new ExportApiError(
      503,
      'STORAGE_UNAVAILABLE',
      'Đã lưu file lên Google Drive nhưng chưa ghi được nhật ký Google Sheets.',
      [
        `request_id: ${requestId}`,
        'Gửi lại với cùng Idempotency-Key để ghi lại nhật ký; file Drive sẽ không bị tạo lại.'
      ],
      10
    );
    err.logged = true; // không thử ghi log lần nữa vì Sheets đang lỗi
    throw err;
  }
  timings.sheetsMs = Date.now() - t0;

  // ---- 8. Hoàn tất. Nếu cập nhật manifest cuối thất bại vẫn trả 200: lần retry sau sẽ tự khôi phục (upsert log, không tạo file). ----
  await setManifest('COMPLETED', {
    sheetsLogged: true,
    completedAt: now().toISOString(),
    errorCode: undefined
  }).catch(() => undefined);

  return {
    requestId,
    html,
    filename: buildDownloadFilename(projectName, input.options.contentScope),
    htmlDriveFileId: manifest.htmlFileId!,
    jsonDriveFileId: manifest.jsonFileId!,
    durationMs: elapsed(),
    replayed: false,
    warningsCount: migrated.warnings.length,
    timings
  };
}

/**
 * Chế độ EXPORT_API_STORAGE_MODE=none: chỉ xác thực dự án, xuất HTML bằng exporter hiện tại và trả về.
 * Không dùng Drive/Sheets/manifest/idempotency; mỗi lần gọi là một lần xuất độc lập.
 */
export async function runExportHtmlWithoutStorage(
  input: Pick<ExportHtmlRequestInput, 'requestId' | 'project' | 'options' | 'startedAtMs'>,
  deps: { config: ExportApiConfig; generateHtml?: ExportHtmlDeps['generateHtml'] }
): Promise<ExportHtmlSuccess> {
  const generateHtml = deps.generateHtml ?? defaultGenerateHtml;
  const migrated = migrateAndValidateProject(input.project);
  if (!migrated.ok) {
    throw new ExportApiError(422, 'INVALID_PROJECT', 'Dữ liệu dự án không hợp lệ.', [migrated.error]);
  }
  const project = migrated.project;
  assertFloorScopeExists(input.options.floorScope, project);

  const t0 = Date.now();
  let html: string;
  try {
    html = await generateHtml(project, {
      contentScope: input.options.contentScope,
      background3D: input.options.background3D,
      floorScope: input.options.floorScope
    });
  } catch {
    throw new ExportApiError(500, 'EXPORT_FAILED', 'Không thể tạo HTML Viewer từ dự án này.');
  }
  const exportMs = Date.now() - t0;
  if (!html || !looksLikeHtml(html)) {
    throw new ExportApiError(500, 'EXPORT_FAILED', 'Bộ xuất HTML trả về nội dung không hợp lệ.');
  }
  const htmlBytes = Buffer.byteLength(html, 'utf8');
  if (htmlBytes > deps.config.maxHtmlBytes) {
    throw new ExportApiError(500, 'EXPORT_FAILED', 'HTML sinh ra vượt giới hạn dung lượng cho phép.', [
      `html_size_bytes: ${htmlBytes}`
    ]);
  }
  return {
    requestId: input.requestId,
    html,
    filename: buildDownloadFilename(project.name, input.options.contentScope),
    durationMs: Date.now() - input.startedAtMs,
    replayed: false,
    warningsCount: migrated.warnings.length,
    timings: { exportMs, driveMs: 0, sheetsMs: 0 }
  };
}
