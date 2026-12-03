import { Unzip, UnzipInflate, UnzipPassThrough, strFromU8 } from 'fflate';
import type {
  AdminAuthStatusPayload,
  AdminListTemplatesPayload,
  AdminMutationSuccessPayload,
  AdminTemplateDetail,
  AdminTemplateHistoryPayload,
  AdminTemplateManifestInput,
  AdminTemplateRestorePayload,
  AdminTemplateRevisionDetailPayload,
  AdminTemplateUpsertPayload
} from '../server/admin/adminTypes';
import type { DesignMode } from '../types/infrastructure';
import { slugifyTemplateId } from './templateLibrary';

export interface ParsedImportedTemplateFiles {
  slug: string;
  manifest: Partial<AdminTemplateManifestInput>;
  projectRawText: string;
  preview: {
    filename: string;
    content: string;
    isBase64: boolean;
  } | null;
}

const VALID_DESIGN_MODES = new Set<DesignMode>([
  'floorplan',
  'topology',
  'rack',
  'cctv',
  'wifi',
  'fiber',
  'electrical',
  'multisite'
]);

export const MAX_ZIP_COMPRESSED_BYTES = 12 * 1024 * 1024;
export const MAX_ZIP_UNCOMPRESSED_BYTES = 16 * 1024 * 1024;
export const MAX_ZIP_SINGLE_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_ZIP_ENTRIES = 40;
export const MAX_ZIP_COMPRESSION_RATIO = 100;
const BLOCKED_EXT_RE = /\.(exe|dll|bat|cmd|sh|ps1|msi|vbs|js|ts|jsx|tsx|php|py|rb)$/i;

function getAdminClientRuntimeContext() {
  if (typeof window === 'undefined') {
    return {
      href: 'node-ssr',
      origin: 'node-ssr',
      pathname: 'node-ssr',
      hash: '',
      isEmbeddedInIframe: false,
      routingConflict: false
    };
  }
  let isEmbeddedInIframe = false;
  try {
    isEmbeddedInIframe = window.self !== window.top;
  } catch {
    isEmbeddedInIframe = true;
  }
  const { href, origin, pathname, hash } = window.location;
  const isExactAdminRoute = pathname === '/admin' || hash === '#/admin';
  const looksLikeAdminVariant = pathname.startsWith('/admin') || hash.startsWith('#/admin');
  return {
    href,
    origin,
    pathname,
    hash,
    isEmbeddedInIframe,
    isExactAdminRoute,
    routingConflict: looksLikeAdminVariant && !isExactAdminRoute
  };
}

function collectResponseHeaders(resp: Response): Record<string, string> {
  const out: Record<string, string> = {};
  resp.headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

async function readResponseDebugBody(resp: Response): Promise<{ parsed: unknown; rawText: string }> {
  try {
    const rawText = await resp.clone().text();
    if (!rawText) return { parsed: null, rawText: '' };
    try {
      return { parsed: JSON.parse(rawText) as unknown, rawText };
    } catch {
      return { parsed: null, rawText: rawText.slice(0, 300) };
    }
  } catch {
    return { parsed: null, rawText: '' };
  }
}

function diagnoseAuthResponse(params: {
  endpoint: string;
  method: string;
  status: number;
  responseHeaders: Record<string, string>;
  body: unknown;
  rawText: string;
}) {
  const ctx = getAdminClientRuntimeContext();
  const contentType = (params.responseHeaders['content-type'] || '').toLowerCase();
  const bodyObj = (params.body && typeof params.body === 'object' ? params.body : {}) as Record<
    string,
    unknown
  >;
  const missingVars = Array.isArray(bodyObj.missingVars) ? bodyObj.missingVars : [];
  const configured = typeof bodyObj.configured === 'boolean' ? bodyObj.configured : undefined;
  const authenticated = typeof bodyObj.authenticated === 'boolean' ? bodyObj.authenticated : undefined;

  const causes: string[] = [];
  if (ctx.routingConflict) {
    causes.push(
      `CLIENT_ROUTING_CONFLICT: URL (${ctx.pathname}${ctx.hash}) matches /admin prefix but not exact '/admin' or '#/admin'`
    );
  }
  if (contentType.includes('text/html') || params.rawText.trim().startsWith('<!')) {
    causes.push(
      'CLIENT_ROUTING_OR_API_FALLBACK_CONFLICT: API endpoint returned HTML instead of JSON (SPA fallback / missing /api/admin route)'
    );
  }
  if (params.status === 404) {
    causes.push('ROUTING_404: /api/admin endpoint not found (running pure Vite without server.ts or serverless /api)');
  }
  if (params.status === 503 || configured === false || missingVars.length > 0) {
    causes.push(
      `MISSING_ENV_VARS: Server missing admin credentials (${missingVars.length > 0 ? missingVars.join(', ') : 'ADMIN_USERNAME / ADMIN_PASSWORD'})`
    );
  }
  if (params.status === 403) {
    causes.push(
      `ORIGIN_VALIDATION_FAILED: Server rejected Origin (${ctx.origin}) via checkAdminOrigin/isOriginAllowed`
    );
  }
  if (params.status === 401) {
    causes.push(
      params.endpoint.includes('/api/admin/templates') || params.method === 'GET'
        ? 'SESSION_VALIDATION_FAILED: HttpOnly session cookie (hachihi_admin_session) missing, expired, or blocked (check iframe third-party cookies / SameSite / HTTPS proxy)'
        : 'INVALID_CREDENTIALS: Submitted username/password did not match server ADMIN_USERNAME/ADMIN_PASSWORD'
    );
  }
  if (params.status === 200 && configured === true && authenticated === false) {
    causes.push(
      ctx.isEmbeddedInIframe
        ? 'SESSION_NOT_AUTHENTICATED (IFRAME_CONTEXT): Not logged in yet, or browser blocked HttpOnly cookie inside iframe'
        : 'SESSION_NOT_AUTHENTICATED: No valid hachihi_admin_session cookie sent yet'
    );
  }
  if (params.status === 429) {
    causes.push(
      `RATE_LIMITED: Too many failed login attempts (Retry-After: ${params.responseHeaders['retry-after'] || 'unknown'}s)`
    );
  }

  console.log('[AdminAuth][Diagnosis]', {
    endpoint: params.endpoint,
    method: params.method,
    status: params.status,
    causes: causes.length > 0 ? causes : ['OK'],
    runtimeContext: ctx
  });
}

export class AdminApiError extends Error {
  readonly status?: number;
  readonly isFatalAuthFailure: boolean;

  constructor(
    message: string,
    options?: { status?: number; isFatalAuthFailure?: boolean; cause?: unknown }
  ) {
    super(message);
    this.name = 'AdminApiError';
    this.status = options?.status;
    this.isFatalAuthFailure = Boolean(options?.isFatalAuthFailure);
    if (options?.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
  }
}

async function parseErrorResponse(resp: Response, fallback: string): Promise<string> {
  try {
    const data = (await resp.json()) as { error?: unknown };
    if (typeof data?.error === 'string' && data.error.trim()) {
      return data.error;
    }
  } catch {
    // ignore non-json error body
  }
  return `${fallback} (HTTP ${resp.status})`;
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatusPayload> {
  const endpoint = '/api/admin/auth';
  const requestHeaders = { Accept: 'application/json' };
  const ctx = getAdminClientRuntimeContext();

  console.log('[AdminAuth][Request] GET /api/admin/auth (check auth & session)', {
    endpoint,
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    headers: requestHeaders,
    payload: null,
    runtimeContext: ctx
  });

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AdminApiError('Ứng dụng đang ngoại tuyến (Offline) — không thể xác thực Admin.', {
      isFatalAuthFailure: true
    });
  }

  let resp: Response;
  try {
    resp = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: requestHeaders
    });
  } catch (err) {
    throw new AdminApiError('Không thể kết nối máy chủ xác thực Admin (/api/admin/auth).', {
      isFatalAuthFailure: true,
      cause: err
    });
  }

  const responseHeaders = collectResponseHeaders(resp);
  const { parsed, rawText } = await readResponseDebugBody(resp);

  console.log('[AdminAuth][Response] GET /api/admin/auth', {
    endpoint,
    status: resp.status,
    statusText: resp.statusText,
    ok: resp.ok,
    headers: responseHeaders,
    body: parsed ?? rawText
  });

  diagnoseAuthResponse({
    endpoint,
    method: 'GET',
    status: resp.status,
    responseHeaders,
    body: parsed,
    rawText
  });

  if (!resp.ok) {
    throw new AdminApiError(
      await parseErrorResponse(resp, 'Không kiểm tra được trạng thái đăng nhập Admin'),
      { status: resp.status, isFatalAuthFailure: true }
    );
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new AdminApiError(
      'Phản hồi từ /api/admin/auth không phải JSON hợp lệ (có thể bị xung đột routing SPA).',
      { status: resp.status, isFatalAuthFailure: true }
    );
  }
  return parsed as AdminAuthStatusPayload;
}

export async function adminLogin(
  username: string,
  password: string
): Promise<{ ok: true; user: { username: string } }> {
  const endpoint = '/api/admin/auth';
  const requestHeaders = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Requested-With': 'HachihiAdmin'
  };
  const redactedPayload = {
    username,
    password: password ? `[REDACTED len=${password.length}]` : ''
  };
  const ctx = getAdminClientRuntimeContext();

  console.log('[AdminAuth][Request] POST /api/admin/auth (login)', {
    endpoint,
    method: 'POST',
    credentials: 'include',
    headers: requestHeaders,
    payload: redactedPayload,
    runtimeContext: ctx
  });

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AdminApiError('Ứng dụng đang ngoại tuyến (Offline) — không thể đăng nhập Admin.', {
      isFatalAuthFailure: true
    });
  }

  let resp: Response;
  try {
    resp = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: requestHeaders,
      body: JSON.stringify({ username, password })
    });
  } catch (err) {
    throw new AdminApiError('Không thể kết nối máy chủ đăng nhập Admin (/api/admin/auth).', {
      isFatalAuthFailure: true,
      cause: err
    });
  }

  const responseHeaders = collectResponseHeaders(resp);
  const { parsed, rawText } = await readResponseDebugBody(resp);

  console.log('[AdminAuth][Response] POST /api/admin/auth', {
    endpoint,
    status: resp.status,
    statusText: resp.statusText,
    ok: resp.ok,
    headers: responseHeaders,
    setCookieNote: 'Browser JS cannot read HttpOnly Set-Cookie header; verify Application -> Cookies -> hachihi_admin_session in DevTools',
    body: parsed ?? rawText
  });

  diagnoseAuthResponse({
    endpoint,
    method: 'POST',
    status: resp.status,
    responseHeaders,
    body: parsed,
    rawText
  });

  if (!resp.ok) {
    const isCredentialOrLimitError = resp.status === 400 || resp.status === 401 || resp.status === 429;
    throw new AdminApiError(
      await parseErrorResponse(resp, 'Đăng nhập Admin thất bại'),
      { status: resp.status, isFatalAuthFailure: !isCredentialOrLimitError }
    );
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new AdminApiError('Phản hồi đăng nhập từ /api/admin/auth không phải JSON hợp lệ.', {
      status: resp.status,
      isFatalAuthFailure: true
    });
  }
  return parsed as { ok: true; user: { username: string } };
}

export async function adminLogout(): Promise<void> {
  const endpoint = '/api/admin/auth?action=logout';
  const requestHeaders = { Accept: 'application/json', 'X-Requested-With': 'HachihiAdmin' };
  console.log('[AdminAuth][Request] POST /api/admin/auth?action=logout', {
    endpoint,
    method: 'POST',
    credentials: 'include',
    headers: requestHeaders,
    payload: null,
    runtimeContext: getAdminClientRuntimeContext()
  });

  const resp = await fetch(endpoint, {
    method: 'POST',
    credentials: 'include',
    headers: requestHeaders
  });

  const responseHeaders = collectResponseHeaders(resp);
  const { parsed, rawText } = await readResponseDebugBody(resp);
  console.log('[AdminAuth][Response] POST /api/admin/auth?action=logout', {
    endpoint,
    status: resp.status,
    statusText: resp.statusText,
    ok: resp.ok,
    headers: responseHeaders,
    body: parsed ?? rawText
  });

  if (!resp.ok) {
    throw new Error(await parseErrorResponse(resp, 'Không thể đăng xuất Admin'));
  }
}

export async function fetchAdminTemplates(): Promise<AdminListTemplatesPayload> {
  const endpoint = '/api/admin/templates';
  const requestHeaders = { Accept: 'application/json' };
  console.log('[AdminAuth][Request] GET /api/admin/templates (authenticated session check)', {
    endpoint,
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    headers: requestHeaders,
    runtimeContext: getAdminClientRuntimeContext()
  });

  const resp = await fetch(endpoint, {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    headers: requestHeaders
  });

  const responseHeaders = collectResponseHeaders(resp);
  const { parsed, rawText } = await readResponseDebugBody(resp);
  console.log('[AdminAuth][Response] GET /api/admin/templates', {
    endpoint,
    status: resp.status,
    statusText: resp.statusText,
    ok: resp.ok,
    headers: responseHeaders,
    bodySummary:
      parsed && typeof parsed === 'object'
        ? {
            keys: Object.keys(parsed as Record<string, unknown>),
            error: (parsed as Record<string, unknown>).error
          }
        : rawText
  });

  if (!resp.ok) {
    diagnoseAuthResponse({
      endpoint,
      method: 'GET',
      status: resp.status,
      responseHeaders,
      body: parsed,
      rawText
    });
    throw new Error(await parseErrorResponse(resp, 'Không tải được danh sách template'));
  }
  return parsed as AdminListTemplatesPayload;
}

export async function fetchAdminTemplateDetail(slug: string): Promise<AdminTemplateDetail> {
  const resp = await fetch(`/api/admin/templates?slug=${encodeURIComponent(slug)}`, {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store'
  });
  if (!resp.ok) {
    throw new Error(await parseErrorResponse(resp, `Không đọc được mẫu "${slug}"`));
  }
  return (await resp.json()) as AdminTemplateDetail;
}

export async function saveAdminTemplate(
  payload: AdminTemplateUpsertPayload
): Promise<AdminMutationSuccessPayload> {
  const resp = await fetch('/api/admin/templates', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'HachihiAdmin' },
    body: JSON.stringify(payload)
  });
  if (!resp.ok) {
    throw new Error(await parseErrorResponse(resp, 'Không lưu được mẫu template'));
  }
  return (await resp.json()) as AdminMutationSuccessPayload;
}

export async function deleteAdminTemplate(slug: string): Promise<AdminMutationSuccessPayload> {
  const resp = await fetch(`/api/admin/templates?slug=${encodeURIComponent(slug)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: { 'X-Requested-With': 'HachihiAdmin' }
  });
  if (!resp.ok) {
    throw new Error(await parseErrorResponse(resp, `Không xóa được mẫu "${slug}"`));
  }
  return (await resp.json()) as AdminMutationSuccessPayload;
}

export async function rebuildAdminCatalog(): Promise<AdminMutationSuccessPayload> {
  const resp = await fetch('/api/admin/templates?action=rebuild', {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-Requested-With': 'HachihiAdmin' }
  });
  if (!resp.ok) {
    throw new Error(await parseErrorResponse(resp, 'Không đồng bộ lại được catalog.json'));
  }
  return (await resp.json()) as AdminMutationSuccessPayload;
}

export async function fetchAdminTemplateHistory(
  slug: string
): Promise<AdminTemplateHistoryPayload> {
  const resp = await fetch(
    `/api/admin/templates?slug=${encodeURIComponent(slug)}&action=history`,
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store'
    }
  );
  if (!resp.ok) {
    throw new Error(await parseErrorResponse(resp, `Không tải được lịch sử phiên bản của "${slug}"`));
  }
  return (await resp.json()) as AdminTemplateHistoryPayload;
}

export async function fetchAdminTemplateRevisionDetail(
  slug: string,
  revisionId: string
): Promise<AdminTemplateRevisionDetailPayload> {
  const resp = await fetch(
    `/api/admin/templates?slug=${encodeURIComponent(slug)}&action=revision&revisionId=${encodeURIComponent(revisionId)}`,
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store'
    }
  );
  if (!resp.ok) {
    throw new Error(await parseErrorResponse(resp, `Không đọc được phiên bản "${revisionId}"`));
  }
  return (await resp.json()) as AdminTemplateRevisionDetailPayload;
}

export async function restoreAdminTemplateVersion(
  payload: AdminTemplateRestorePayload
): Promise<AdminMutationSuccessPayload> {
  const resp = await fetch('/api/admin/templates?action=restore', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'HachihiAdmin' },
    body: JSON.stringify(payload)
  });
  if (!resp.ok) {
    throw new Error(await parseErrorResponse(resp, `Không khôi phục được phiên bản của "${payload.slug}"`));
  }
  return (await resp.json()) as AdminMutationSuccessPayload;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function getPreviewMime(ext: string): string {
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'webp') return 'image/webp';
  return 'image/svg+xml';
}

function normalizeZipEntryPath(rawPath: string): string {
  return rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

function assertSafeZipEntryPath(normalizedPath: string): void {
  if (normalizedPath.split('/').some(seg => seg === '..') || normalizedPath.includes('\0')) {
    throw new Error(`Đường dẫn không an toàn trong ZIP: "${normalizedPath}".`);
  }
  if (BLOCKED_EXT_RE.test(normalizedPath)) {
    throw new Error(`Tệp thực thi không được phép trong gói template: "${normalizedPath}".`);
  }
}

/**
 * Pre-decompression ZIP header & Central Directory inspection (anti-ZIP-bomb Layer 1).
 * Rejects invalid archives, encrypted entries, Zip64 bombs, path traversal, >40 entries,
 * >8MB per entry, >16MB total uncompressed, or >100x compression ratio before inflating.
 */
export function inspectZipCentralDirectoryBeforeUnzip(buf: Uint8Array): void {
  if (buf.byteLength < 22 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
    throw new Error('Tệp tải lên không đúng định dạng ZIP hợp lệ.');
  }
  if (buf.byteLength > MAX_ZIP_COMPRESSED_BYTES) {
    throw new Error('Tệp ZIP vượt quá giới hạn 12MB.');
  }

  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const minSearch = Math.max(0, buf.byteLength - 65558);
  let eocdOffset = -1;
  for (let i = buf.byteLength - 22; i >= minSearch; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      const commentLen = view.getUint16(i + 20, true);
      if (i + 22 + commentLen <= buf.byteLength) {
        eocdOffset = i;
        break;
      }
    }
  }

  if (eocdOffset === -1) {
    throw new Error('Không tìm thấy cấu trúc mục lục hợp lệ (EOCD) trong tệp ZIP.');
  }

  const diskNumber = view.getUint16(eocdOffset + 4, true);
  const cdDisk = view.getUint16(eocdOffset + 6, true);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdSize = view.getUint32(eocdOffset + 12, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  if (diskNumber !== 0 || cdDisk !== 0) {
    throw new Error('Không hỗ trợ tệp ZIP chia nhiều phân vùng.');
  }
  if (totalEntries === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    throw new Error('Gói ZIP64 vượt ngưỡng an toàn cho phép.');
  }
  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error(`Gói ZIP chứa quá nhiều tệp (tối đa ${MAX_ZIP_ENTRIES} tệp).`);
  }
  if (cdOffset + cdSize > eocdOffset) {
    throw new Error('Mục lục Central Directory của tệp ZIP bị hỏng hoặc bị giả mạo.');
  }

  let cursor = cdOffset;
  let declaredTotalUncompressed = 0;
  for (let idx = 0; idx < totalEntries && cursor + 46 <= cdOffset + cdSize; idx++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error('Cấu trúc tệp trong Central Directory ZIP không hợp lệ.');
    }
    const flags = view.getUint16(cursor + 8, true);
    const compSize = view.getUint32(cursor + 20, true);
    const uncompSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);

    if (flags & 0x0001) {
      throw new Error('Không hỗ trợ giải nén tệp ZIP có đặt mật khẩu.');
    }

    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > cdOffset + cdSize) {
      throw new Error('Tên tệp trong mục lục ZIP vượt quá kích thước mục lục.');
    }
    const rawName = strFromU8(buf.subarray(nameStart, nameEnd));
    const normalized = normalizeZipEntryPath(rawName);
    if (normalized && !normalized.endsWith('/')) {
      assertSafeZipEntryPath(normalized);
    }

    if (uncompSize > MAX_ZIP_SINGLE_FILE_BYTES) {
      throw new Error(`Tệp "${normalized || 'unknown'}" vượt quá giới hạn 8MB cho phép.`);
    }
    declaredTotalUncompressed += uncompSize;
    if (declaredTotalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
      throw new Error('Tổng dung lượng giải nén ZIP khai báo vượt quá 16MB.');
    }
    if (
      uncompSize > 256 * 1024 &&
      uncompSize / Math.max(1, compSize) > MAX_ZIP_COMPRESSION_RATIO
    ) {
      throw new Error(`Tệp "${normalized || 'unknown'}" có tỷ lệ nén bất thường (nghi vấn ZIP bomb).`);
    }

    cursor = nameEnd + extraLen + commentLen;
  }
}

/**
 * Streaming ZIP extractor (anti-ZIP-bomb Layer 2).
 * Counts decoded bytes chunk-by-chunk during inflation and aborts immediately
 * even if a crafted ZIP lies about uncompressedSize in its headers.
 */
export function extractSafeZipEntries(buf: Uint8Array): Map<string, Uint8Array> {
  inspectZipCentralDirectoryBeforeUnzip(buf);

  const entryBytes = new Map<string, Uint8Array>();
  let entryCount = 0;
  let totalUncompressedBytes = 0;
  let abortedError: Error | null = null;

  const unzipper = new Unzip();
  unzipper.register(UnzipPassThrough);
  unzipper.register(UnzipInflate);

  unzipper.onfile = file => {
    if (abortedError) return;

    const normalized = normalizeZipEntryPath(file.name);
    if (!normalized || normalized.endsWith('/')) {
      return;
    }

    entryCount += 1;
    if (entryCount > MAX_ZIP_ENTRIES) {
      abortedError = new Error(`Gói ZIP chứa quá nhiều tệp (tối đa ${MAX_ZIP_ENTRIES} tệp).`);
      return;
    }

    try {
      assertSafeZipEntryPath(normalized);
    } catch (err) {
      abortedError = err instanceof Error ? err : new Error('Đường dẫn trong ZIP không hợp lệ.');
      return;
    }

    if (typeof file.originalSize === 'number' && file.originalSize > MAX_ZIP_SINGLE_FILE_BYTES) {
      abortedError = new Error(`Tệp "${normalized}" vượt quá giới hạn 8MB.`);
      return;
    }

    const fileChunks: Uint8Array[] = [];
    let fileBytes = 0;

    file.ondata = (err, chunk, final) => {
      if (abortedError) return;
      if (err) {
        abortedError = new Error(`Không thể giải nén "${normalized}": ${err.message}`);
        file.terminate();
        return;
      }

      if (chunk.byteLength > 0) {
        fileBytes += chunk.byteLength;
        totalUncompressedBytes += chunk.byteLength;

        if (fileBytes > MAX_ZIP_SINGLE_FILE_BYTES) {
          abortedError = new Error(`Tệp "${normalized}" vượt quá giới hạn giải nén 8MB.`);
          file.terminate();
          return;
        }
        if (totalUncompressedBytes > MAX_ZIP_UNCOMPRESSED_BYTES) {
          abortedError = new Error('Tổng dung lượng giải nén ZIP vượt quá 16MB.');
          file.terminate();
          return;
        }
        if (
          totalUncompressedBytes >
          Math.max(2 * 1024 * 1024, buf.byteLength * MAX_ZIP_COMPRESSION_RATIO)
        ) {
          abortedError = new Error(
            'Phát hiện dung lượng bung nén vượt ngưỡng tỷ lệ an toàn (nghi vấn ZIP bomb).'
          );
          file.terminate();
          return;
        }

        fileChunks.push(new Uint8Array(chunk));
      }

      if (final) {
        const merged = new Uint8Array(fileBytes);
        let offset = 0;
        for (const part of fileChunks) {
          merged.set(part, offset);
          offset += part.byteLength;
        }
        entryBytes.set(normalized, merged);
      }
    };

    try {
      file.start();
    } catch (err) {
      abortedError = new Error(
        err instanceof Error ? `Phương thức nén trong ZIP không được hỗ trợ: ${err.message}` : 'Lỗi giải nén ZIP.'
      );
    }
  };

  const SLICE_BYTES = 65536;
  for (let offset = 0; offset < buf.byteLength; offset += SLICE_BYTES) {
    const end = Math.min(offset + SLICE_BYTES, buf.byteLength);
    const isFinal = end === buf.byteLength;
    unzipper.push(buf.subarray(offset, end), isFinal);
    if (abortedError) {
      throw abortedError;
    }
  }

  if (abortedError) {
    throw abortedError;
  }
  return entryBytes;
}

export async function parseImportedTemplateFiles(
  fileList: File[]
): Promise<ParsedImportedTemplateFiles> {
  if (fileList.length === 0) {
    throw new Error('Vui lòng chọn ít nhất một tệp (.zip hoặc template.json / project.json).');
  }

  let entryBytes = new Map<string, Uint8Array>();

  if (fileList.length === 1 && fileList[0].name.toLowerCase().endsWith('.zip')) {
    const zipFile = fileList[0];
    if (zipFile.size > MAX_ZIP_COMPRESSED_BYTES) {
      throw new Error('Tệp ZIP vượt quá giới hạn 12MB.');
    }
    const buf = new Uint8Array(await zipFile.arrayBuffer());
    entryBytes = extractSafeZipEntries(buf);
  } else {
    let totalBytes = 0;
    for (const file of fileList) {
      const rel = normalizeZipEntryPath(
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
      );
      assertSafeZipEntryPath(rel);
      totalBytes += file.size;
      if (file.size > MAX_ZIP_SINGLE_FILE_BYTES || totalBytes > MAX_ZIP_UNCOMPRESSED_BYTES) {
        throw new Error('Tổng dung lượng tệp mẫu vượt quá giới hạn 16MB.');
      }
      entryBytes.set(rel, new Uint8Array(await file.arrayBuffer()));
    }
  }

  let detectedSlug = '';
  let manifestRawText = '';
  let projectRawText = '';
  let previewItem: { filename: string; bytes: Uint8Array } | null = null;

  for (const [fullPath, bytes] of entryBytes.entries()) {
    const segments = fullPath.split('/').filter(Boolean);
    const basename = segments[segments.length - 1]?.toLowerCase() || '';
    if (segments.length >= 2 && !detectedSlug) {
      detectedSlug = segments[segments.length - 2];
    }

    if (basename === 'template.json') {
      manifestRawText = strFromU8(bytes);
    } else if (basename === 'project.json' || basename.endsWith('.project.json')) {
      projectRawText = strFromU8(bytes);
    } else if (/^preview\.(svg|png|jpg|jpeg|webp)$/i.test(basename)) {
      previewItem = {
        filename: basename === 'preview.jpeg' ? 'preview.jpg' : basename,
        bytes
      };
    }
  }

  let parsedManifest: Record<string, unknown> = {};
  if (manifestRawText) {
    try {
      const obj = JSON.parse(manifestRawText);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        parsedManifest = obj as Record<string, unknown>;
      }
    } catch {
      throw new Error('Tệp template.json trong gói không đúng định dạng JSON.');
    }
  }

  if (!projectRawText) {
    // Allow importing a standalone project.json / .hachihi.json file too
    const jsonFallback = Array.from(entryBytes.entries()).find(
      ([p]) => p.toLowerCase().endsWith('.json') && !p.toLowerCase().endsWith('template.json') && !p.toLowerCase().endsWith('catalog.json')
    );
    if (jsonFallback) {
      projectRawText = strFromU8(jsonFallback[1]);
    }
  }

  if (!projectRawText) {
    throw new Error('Không tìm thấy tệp project.json trong gói hoặc các tệp đã chọn.');
  }

  let parsedProjectObj: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(projectRawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('invalid');
    }
    parsedProjectObj = parsed as Record<string, unknown>;
  } catch {
    throw new Error('Tệp project.json không đúng cú pháp JSON hợp lệ.');
  }

  const name =
    (typeof parsedManifest.name === 'string' && parsedManifest.name.trim()) ||
    (typeof parsedProjectObj.name === 'string' && parsedProjectObj.name.trim()) ||
    'Mẫu thiết kế mới';
  const slug = slugifyTemplateId(detectedSlug || (typeof parsedManifest.id === 'string' ? parsedManifest.id : '') || name);
  const rawMode =
    (typeof parsedManifest.mode === 'string' ? parsedManifest.mode : undefined) ||
    (typeof parsedProjectObj.activeMode === 'string' ? parsedProjectObj.activeMode : undefined) ||
    'topology';
  const mode: DesignMode = VALID_DESIGN_MODES.has(rawMode as DesignMode)
    ? (rawMode as DesignMode)
    : 'topology';

  const manifest: Partial<AdminTemplateManifestInput> = {
    id:
      (typeof parsedManifest.id === 'string' && parsedManifest.id.trim()) || slug,
    name,
    category:
      (typeof parsedManifest.category === 'string' && parsedManifest.category.trim()) ||
      'Mạng LAN',
    mode,
    badge:
      (typeof parsedManifest.badge === 'string' && parsedManifest.badge.trim()) ||
      'Custom',
    version:
      (typeof parsedManifest.version === 'string' && parsedManifest.version.trim()) ||
      '1.0.0',
    author:
      (typeof parsedManifest.author === 'string' && parsedManifest.author.trim()) ||
      'HACHIHI',
    description:
      typeof parsedManifest.description === 'string' ? parsedManifest.description : '',
    highlights: Array.isArray(parsedManifest.highlights)
      ? parsedManifest.highlights.filter((x): x is string => typeof x === 'string')
      : [],
    tags: Array.isArray(parsedManifest.tags)
      ? parsedManifest.tags.filter((x): x is string => typeof x === 'string')
      : []
  };

  let preview: ParsedImportedTemplateFiles['preview'] = null;
  if (previewItem) {
    const ext = previewItem.filename.split('.').pop()!.toLowerCase();
    if (ext === 'svg') {
      preview = {
        filename: 'preview.svg',
        content: strFromU8(previewItem.bytes),
        isBase64: false
      };
    } else {
      preview = {
        filename: previewItem.filename,
        content: `data:${getPreviewMime(ext)};base64,${uint8ToBase64(previewItem.bytes)}`,
        isBase64: true
      };
    }
  }

  return {
    slug,
    manifest,
    projectRawText,
    preview
  };
}
