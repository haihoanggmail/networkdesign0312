import { authenticateClient } from './exportHtmlAuth';
import { loadExportApiConfig } from './exportHtmlConfig';
import { buildContentDisposition, generateRequestId } from './exportHtmlFilename';
import { computePayloadHash, parseIdempotencyKey } from './exportHtmlIdempotency';
import { acquireExportSlot } from './exportHtmlRateLimit';
import { runExportHtml, runExportHtmlWithoutStorage, buildLogRecord } from './exportHtmlService';
import type { ExportHtmlDeps } from './exportHtmlService';
import { ExportApiError, DEFAULT_EXPORT_OPTIONS } from './exportHtmlTypes';
import type { ExportApiClient, ExportApiConfig, ExportDriveStorage, ExportLogStorage } from './exportHtmlTypes';
import { assertJsonContentType, parseExportRequest } from './exportHtmlValidator';
import type { QueryBag, RequestMode } from './exportHtmlValidator';
import { getGoogleExportStorage } from '../google/googleExportStorage';

export type HeaderBag = Record<string, string | string[] | undefined>;

export interface ExportHttpRequest {
  method?: string;
  headers: HeaderBag;
  /** Body thô (Express). Nếu có, JSON gốc được lưu nguyên văn. */
  rawBody?: Buffer | string;
  /** Body đã được runtime parse sẵn (Vercel). JSON gốc khi đó được pretty-print lại từ đối tượng. */
  parsedBody?: unknown;
  rawByteLength?: number;
  /** Query string đã parse; dùng để truyền tùy chọn khi body là nguyên file JSON dự án. */
  query?: QueryBag;
}

export interface ExportHttpResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface ExportControllerDeps {
  config?: ExportApiConfig;
  getStorage?: () => { ok: true; drive: ExportDriveStorage; sheets: ExportLogStorage } | { ok: false };
  generateHtml?: ExportHtmlDeps['generateHtml'];
  now?: () => Date;
  retry?: ExportHtmlDeps['retry'];
  log?: (entry: Record<string, unknown>) => void;
}

/** Không ghi nhật ký Sheets cho các lỗi này: chưa biết client, tránh spam, hoặc là trạng thái tạm. */
const SKIP_FAILURE_LOG = new Set(['UNAUTHORIZED', 'FORBIDDEN', 'RATE_LIMITED', 'REQUEST_IN_PROGRESS', 'API_DISABLED', 'METHOD_NOT_ALLOWED']);

function header(headers: HeaderBag, name: string): string | undefined {
  const v = headers[name] ?? headers[name.toLowerCase()];
  return Array.isArray(v) ? v[0] : v;
}

function errorResponse(requestId: string, err: ExportApiError): ExportHttpResponse {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Request-ID': requestId
  };
  if (err.retryAfterSec) headers['Retry-After'] = String(err.retryAfterSec);
  return {
    status: err.status,
    headers,
    body: JSON.stringify({
      success: false,
      request_id: requestId,
      error_code: err.code,
      message: err.message,
      details: err.details
    })
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new ExportApiError(504, 'EXPORT_TIMEOUT', 'Quá thời gian xử lý. Có thể thử lại với cùng Idempotency-Key.')),
      ms
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer)) as Promise<T>;
}

function defaultGetStorage(): ReturnType<NonNullable<ExportControllerDeps['getStorage']>> {
  const res = getGoogleExportStorage();
  if (!res.ok) return { ok: false };
  return { ok: true, drive: res.storage.drive, sheets: res.storage.sheets };
}

export async function handleExportHtmlRequest(
  req: ExportHttpRequest,
  deps: ExportControllerDeps = {}
): Promise<ExportHttpResponse> {
  const startedAtMs = Date.now();
  const requestId = generateRequestId(deps.now?.());
  const config = deps.config ?? loadExportApiConfig();
  const log = deps.log ?? ((entry: Record<string, unknown>) => console.info(JSON.stringify(entry)));

  let client: ExportApiClient | undefined;
  let idempotencyKey: string | undefined;
  let releaseSlot: (() => void) | undefined;
  let payloadSize = 0;
  let projectIdForLog = '';
  let optionsForLog = DEFAULT_EXPORT_OPTIONS;
  let metadataForLog = {};
  let effectiveRequestId = requestId;

  try {
    if ((req.method || '').toUpperCase() !== 'POST') {
      throw new ExportApiError(405, 'METHOD_NOT_ALLOWED', 'Chỉ hỗ trợ phương thức POST.');
    }
    if (!config.enabled) {
      throw new ExportApiError(404, 'API_DISABLED', 'API xuất HTML chưa được bật.');
    }

    if (config.clients.length === 0) {
      // Chỉ ghi log máy chủ (xem Vercel Logs); không tiết lộ cho client bên ngoài.
      log({
        event: 'export_html_config_error',
        request_id: requestId,
        message: 'Không nạp được API Key nào: kiểm tra EXPORT_API_KEYS_JSON (JSON hợp lệ, khóa >= 16 ký tự) hoặc EXPORT_API_KEY.'
      });
    }
    client = authenticateClient(header(req.headers, 'authorization'), config.clients);
    releaseSlot = acquireExportSlot(client.clientId, client.rateLimit, config.maxConcurrent);

    idempotencyKey = parseIdempotencyKey(req.headers['idempotency-key']);
    assertJsonContentType(header(req.headers, 'content-type'));

    // Kích thước: ưu tiên số byte thực nhận được, rồi tới Content-Length.
    const rawText =
      req.rawBody === undefined ? undefined : Buffer.isBuffer(req.rawBody) ? req.rawBody.toString('utf8') : req.rawBody;
    payloadSize =
      req.rawBody !== undefined
        ? Buffer.byteLength(req.rawBody)
        : req.rawByteLength ?? Number(header(req.headers, 'content-length') || 0);
    if (payloadSize > config.maxBodyBytes) {
      throw new ExportApiError(
        413,
        'PAYLOAD_TOO_LARGE',
        `JSON vượt giới hạn ${config.maxBodyBytes} byte.`
      );
    }

    let body: unknown;
    if (rawText !== undefined) {
      if (!rawText.trim()) throw new ExportApiError(400, 'INVALID_REQUEST', 'Request body rỗng.');
      try {
        body = JSON.parse(rawText);
      } catch {
        throw new ExportApiError(400, 'INVALID_REQUEST', 'Request body không phải JSON hợp lệ.');
      }
    } else if (req.parsedBody !== undefined) {
      body = req.parsedBody;
      if (!payloadSize) payloadSize = Buffer.byteLength(JSON.stringify(body));
      if (payloadSize > config.maxBodyBytes) {
        throw new ExportApiError(413, 'PAYLOAD_TOO_LARGE', `JSON vượt giới hạn ${config.maxBodyBytes} byte.`);
      }
    } else {
      throw new ExportApiError(400, 'INVALID_REQUEST', 'Request body rỗng.');
    }

    const envelope = parseExportRequest(body, client, req.query);
    const requestMode: RequestMode = envelope.mode;
    optionsForLog = envelope.options;
    metadataForLog = envelope.metadata;
    const projectRecord = envelope.project as Record<string, unknown>;
    projectIdForLog = typeof projectRecord.id === 'string' ? projectRecord.id.slice(0, 120) : '';

    const storageNone = config.storageMode === 'none';
    const storage = storageNone ? ({ ok: false } as const) : (deps.getStorage ?? defaultGetStorage)();
    if (!storageNone && !storage.ok) {
      // Thiếu cấu hình Google là lỗi vận hành phía server: không lộ tên biến cho client bên ngoài.
      log({ event: 'export_html_config_error', request_id: requestId, message: 'Google storage chưa được cấu hình đầy đủ.' });
      throw new ExportApiError(503, 'STORAGE_UNAVAILABLE', 'Dịch vụ lưu trữ Google chưa sẵn sàng.');
    }

    // Ở chế độ raw, tùy chọn nằm ngoài body nên phải đưa vào hash để "cùng key, khác tùy chọn" bị coi là khác payload.
    const hashSource =
      requestMode === 'raw' ? { rawProject: body, options: envelope.options, metadata: envelope.metadata } : body;

    const result = await withTimeout(
      storageNone || !storage.ok
        ? runExportHtmlWithoutStorage(
            { requestId, project: envelope.project, options: envelope.options, startedAtMs },
            { config, generateHtml: deps.generateHtml }
          )
        : runExportHtml(
            {
              requestId,
              client,
              idempotencyKey,
              originalRequest: body,
              rawJsonText: rawText,
              project: envelope.project,
              options: envelope.options,
              metadata: envelope.metadata,
              payloadHash: computePayloadHash(hashSource),
              payloadSizeBytes: payloadSize,
              startedAtMs
            },
            {
              drive: storage.drive,
              sheets: storage.sheets,
              config,
              generateHtml: deps.generateHtml,
              now: deps.now,
              retry: deps.retry
            }
          ),
      config.timeoutMs
    );
    effectiveRequestId = result.requestId;

    const htmlBytes = Buffer.byteLength(result.html, 'utf8');
    if (config.maxResponseBytes && htmlBytes > config.maxResponseBytes) {
      // File đã an toàn trên Drive; nền tảng không cho trả response lớn hơn giới hạn.
      throw new ExportApiError(
        413,
        'RESPONSE_TOO_LARGE',
        result.htmlDriveFileId
          ? 'HTML đã được lưu lên Google Drive nhưng quá lớn để trả trực tiếp qua nền tảng hiện tại.'
          : 'HTML quá lớn để trả trực tiếp qua nền tảng hiện tại. Hãy chạy API bằng Express/VPS.',
        [
          `html_size_bytes: ${htmlBytes}`,
          ...(result.htmlDriveFileId ? [`drive_html_file_id: ${result.htmlDriveFileId}`] : []),
          `request_id: ${result.requestId}`
        ]
      );
    }

    log({
      event: 'export_html',
      request_id: result.requestId,
      client_id: client.clientId,
      project_id: projectIdForLog,
      payload_size: payloadSize,
      html_size: htmlBytes,
      export_duration: result.timings.exportMs,
      drive_upload_duration: result.timings.driveMs,
      sheets_write_duration: result.timings.sheetsMs,
      total_duration: Date.now() - startedAtMs,
      status: result.replayed ? 'REPLAYED' : 'COMPLETED',
      error_code: ''
    });

    const headers: Record<string, string> = {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': buildContentDisposition(result.filename),
      'X-Request-ID': result.requestId,
      'X-Export-Status': 'completed',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    };
    if (result.htmlDriveFileId && result.jsonDriveFileId) {
      headers['X-Drive-HTML-File-ID'] = result.htmlDriveFileId;
      headers['X-Drive-JSON-File-ID'] = result.jsonDriveFileId;
    } else {
      headers['X-Storage'] = 'none';
    }
    if (result.replayed) headers['X-Idempotent-Replay'] = 'true';
    if (result.warningsCount > 0) headers['X-Export-Warnings'] = String(result.warningsCount);
    return { status: 200, headers, body: result.html };
  } catch (raw) {
    const err =
      raw instanceof ExportApiError
        ? raw
        : new ExportApiError(500, 'EXPORT_FAILED', 'Lỗi nội bộ khi xử lý yêu cầu xuất.');
    if (!(raw instanceof ExportApiError)) {
      // Chỉ log tên lỗi — không log stack/message có thể chứa dữ liệu dự án.
      log({ event: 'export_html_unexpected', request_id: requestId, error_name: raw instanceof Error ? raw.name : typeof raw });
    }

    // Spec 7.4: vẫn ghi nhật ký lỗi nếu biết client và Sheets hoạt động.
    if (client && config.storageMode !== 'none' && !err.logged && !SKIP_FAILURE_LOG.has(err.code)) {
      try {
        const storage = (deps.getStorage ?? defaultGetStorage)();
        if (storage.ok) {
          await storage.sheets.appendLog(
            buildLogRecord(
              {
                requestId: effectiveRequestId,
                clientId: client.clientId,
                idempotencyKey,
                projectId: projectIdForLog,
                options: optionsForLog,
                metadata: metadataForLog,
                payloadSizeBytes: payloadSize,
                retryCount: 0,
                apiVersion: config.apiVersion,
                exporterVersion: config.exporterVersion
              },
              'FAILED',
              'SYNCED',
              Date.now() - startedAtMs,
              deps.now?.() ?? new Date(),
              { code: err.code, message: err.message }
            )
          );
        }
      } catch {
        // Sheets lỗi thì bỏ qua: lỗi gốc mới là thứ cần trả cho client.
      }
    }

    log({
      event: 'export_html',
      request_id: effectiveRequestId,
      client_id: client?.clientId ?? '',
      project_id: projectIdForLog,
      payload_size: payloadSize,
      total_duration: Date.now() - startedAtMs,
      status: 'FAILED',
      error_code: err.code
    });
    return errorResponse(effectiveRequestId, err);
  } finally {
    releaseSlot?.();
  }
}

export { errorResponse as buildExportErrorResponse };
