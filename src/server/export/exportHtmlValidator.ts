import type { ExportContentScope } from '../../services/export/exportTypes';
import {
  DEFAULT_EXPORT_OPTIONS,
  ExportApiError
} from './exportHtmlTypes';
import type { ExportApiClient, ExportHtmlOptions, ExportMetadata } from './exportHtmlTypes';

const VALID_SCOPES: ExportContentScope[] = ['2d', '3d', 'both'];
const MAX_JSON_DEPTH = 64;
const MAX_FLOOR_ID_LENGTH = 128;
const MAX_METADATA_VALUE_LENGTH = 200;

/** Các khóa không bao giờ được client gửi (mục 4.3 & 13.2) -> 400 thay vì lặng lẽ bỏ qua. */
const FORBIDDEN_METADATA_KEYS = /^(folder|file|drive|parent|path|local|dir|root|url|uri|token|secret|password|credential|api[-_]?key|private|email|account|service|authorization)/i;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

export function exceedsJsonDepth(value: unknown, maxDepth = MAX_JSON_DEPTH): boolean {
  const stack: Array<{ v: unknown; d: number }> = [{ v: value, d: 1 }];
  while (stack.length > 0) {
    const { v, d } = stack.pop()!;
    if (v === null || typeof v !== 'object') continue;
    if (d > maxDepth) return true;
    const children = Array.isArray(v) ? v : Object.values(v as Record<string, unknown>);
    for (const child of children) stack.push({ v: child, d: d + 1 });
  }
  return false;
}

export function assertJsonContentType(contentType: string | string[] | undefined): void {
  const raw = Array.isArray(contentType) ? contentType[0] : contentType;
  const mime = (raw || '').split(';')[0].trim().toLowerCase();
  if (mime !== 'application/json') {
    throw new ExportApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type phải là application/json.');
  }
}

export function parseOptions(raw: unknown): ExportHtmlOptions {
  const options: ExportHtmlOptions = { ...DEFAULT_EXPORT_OPTIONS };
  if (raw === undefined || raw === null) return options;
  if (!isPlainObject(raw)) {
    throw new ExportApiError(400, 'INVALID_REQUEST', '`options` phải là một đối tượng JSON.');
  }
  const details: string[] = [];
  const allowed = new Set(['contentScope', 'background3D', 'floorScope']);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) {
      // Đặc biệt chặn viewer3DRuntimeJs: tài nguyên nội bộ do server tự tải (mục 2.4).
      details.push(`Tùy chọn không được hỗ trợ: ${key}`);
    }
  }

  if (raw.contentScope !== undefined) {
    if (typeof raw.contentScope === 'string' && VALID_SCOPES.includes(raw.contentScope as ExportContentScope)) {
      options.contentScope = raw.contentScope as ExportContentScope;
    } else {
      details.push('contentScope phải là "2d", "3d" hoặc "both".');
    }
  }
  if (raw.background3D !== undefined) {
    if (raw.background3D === 'light' || raw.background3D === 'dark') {
      options.background3D = raw.background3D;
    } else {
      details.push('background3D phải là "light" hoặc "dark".');
    }
  }
  if (raw.floorScope !== undefined) {
    if (
      typeof raw.floorScope === 'string' &&
      raw.floorScope.length > 0 &&
      raw.floorScope.length <= MAX_FLOOR_ID_LENGTH &&
      !/[\u0000-\u001f\u007f]/.test(raw.floorScope)
    ) {
      options.floorScope = raw.floorScope;
    } else {
      details.push('floorScope phải là "all", "active" hoặc một floorId hợp lệ.');
    }
  }
  if (details.length > 0) {
    throw new ExportApiError(400, 'INVALID_REQUEST', 'Tùy chọn xuất không hợp lệ.', details);
  }
  return options;
}

export function parseMetadata(raw: unknown): ExportMetadata {
  if (raw === undefined || raw === null) return {};
  if (!isPlainObject(raw)) {
    throw new ExportApiError(400, 'INVALID_REQUEST', '`metadata` phải là một đối tượng JSON.');
  }
  const forbidden = Object.keys(raw).filter(k => FORBIDDEN_METADATA_KEYS.test(k));
  if (forbidden.length > 0) {
    throw new ExportApiError(
      400,
      'INVALID_REQUEST',
      'metadata chứa trường không được phép.',
      forbidden.map(k => `Không được gửi trường: ${k}`)
    );
  }
  const clean = (v: unknown): string | undefined => {
    if (typeof v !== 'string') return undefined;
    const s = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, MAX_METADATA_VALUE_LENGTH);
    return s || undefined;
  };
  // Chỉ giữ danh sách trường cho phép; mọi trường khác bị bỏ.
  return {
    source: clean(raw.source),
    requestedBy: clean(raw.requestedBy),
    externalReference: clean(raw.externalReference)
  };
}

export interface ParsedEnvelope {
  project: unknown;
  options: ExportHtmlOptions;
  metadata: ExportMetadata;
}

export function parseEnvelope(body: unknown, client: ExportApiClient): ParsedEnvelope {
  if (!isPlainObject(body)) {
    throw new ExportApiError(400, 'INVALID_REQUEST', 'Request body phải là một đối tượng JSON.');
  }
  if (!isPlainObject(body.project)) {
    throw new ExportApiError(400, 'INVALID_REQUEST', 'Thiếu trường bắt buộc `project` (đối tượng JSON).');
  }
  if (exceedsJsonDepth(body)) {
    throw new ExportApiError(400, 'INVALID_REQUEST', `JSON lồng quá sâu (tối đa ${MAX_JSON_DEPTH} cấp).`);
  }
  const options = parseOptions(body.options);
  const metadata = parseMetadata(body.metadata);

  if (!client.allowedScopes.includes(options.contentScope)) {
    throw new ExportApiError(
      403,
      'FORBIDDEN',
      `API Key không có quyền xuất contentScope "${options.contentScope}".`
    );
  }
  return { project: body.project, options, metadata };
}

/**
 * `scanProjectFloors()` hiện tại âm thầm quay về '__ALL__' khi floorId không tồn tại,
 * nên API phải tự kiểm tra để trả 404 FLOOR_NOT_FOUND thay vì xuất sai phạm vi.
 */
export function assertFloorScopeExists(
  floorScope: string,
  project: { floors?: Array<{ id?: string }> }
): void {
  if (floorScope === 'all' || floorScope === 'active') return;
  const exists = (project.floors || []).some(f => f && f.id === floorScope);
  if (!exists) {
    throw new ExportApiError(404, 'FLOOR_NOT_FOUND', 'Không tìm thấy tầng được yêu cầu.', [
      `floorScope: ${floorScope}`
    ]);
  }
}

export type RequestMode = 'envelope' | 'raw';
export type QueryBag = Record<string, string | string[] | undefined>;

export interface ParsedExportRequest extends ParsedEnvelope {
  /** envelope: `{ project, options, metadata }`. raw: body chính là nội dung file JSON dự án. */
  mode: RequestMode;
}

function firstQueryValue(v: string | string[] | undefined): string | undefined {
  const value = Array.isArray(v) ? v[0] : v;
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/** Ở chế độ raw, tùy chọn lấy từ query string: ?contentScope=both&background3D=dark&floorScope=all */
export function optionsFromQuery(query: QueryBag | undefined): ExportHtmlOptions {
  const raw: Record<string, unknown> = {};
  for (const key of ['contentScope', 'background3D', 'floorScope']) {
    const v = firstQueryValue(query?.[key]);
    if (v !== undefined) raw[key] = v;
  }
  return parseOptions(Object.keys(raw).length > 0 ? raw : undefined);
}

export function metadataFromQuery(query: QueryBag | undefined): ExportMetadata {
  const raw: Record<string, unknown> = {};
  for (const key of ['source', 'requestedBy', 'externalReference']) {
    const v = firstQueryValue(query?.[key]);
    if (v !== undefined) raw[key] = v;
  }
  return parseMetadata(Object.keys(raw).length > 0 ? raw : undefined);
}

/**
 * Nhận hai dạng body:
 *  - envelope: `{ "project": {...}, "options": {...}, "metadata": {...} }`
 *  - raw: nguyên nội dung file JSON dự án (như file nhập vào web), tùy chọn truyền bằng query string.
 */
export function parseExportRequest(body: unknown, client: ExportApiClient, query?: QueryBag): ParsedExportRequest {
  if (!isPlainObject(body)) {
    throw new ExportApiError(400, 'INVALID_REQUEST', 'Request body phải là một đối tượng JSON.');
  }
  if (isPlainObject(body.project)) {
    return { ...parseEnvelope(body, client), mode: 'envelope' };
  }
  // Dự án thật luôn có `nodes` và/hoặc `assets` ở cấp cao nhất (migrateAndValidateProject yêu cầu cả hai).
  if (!('nodes' in body) && !('assets' in body)) {
    throw new ExportApiError(
      400,
      'INVALID_REQUEST',
      'Thiếu trường bắt buộc `project`.',
      ['Gửi {"project": {...}} hoặc gửi nguyên nội dung file JSON dự án làm body.']
    );
  }
  if (exceedsJsonDepth(body)) {
    throw new ExportApiError(400, 'INVALID_REQUEST', `JSON lồng quá sâu (tối đa ${MAX_JSON_DEPTH} cấp).`);
  }
  const options = optionsFromQuery(query);
  const metadata = metadataFromQuery(query);
  if (!client.allowedScopes.includes(options.contentScope)) {
    throw new ExportApiError(403, 'FORBIDDEN', `API Key không có quyền xuất contentScope "${options.contentScope}".`);
  }
  return { project: body, options, metadata, mode: 'raw' };
}
