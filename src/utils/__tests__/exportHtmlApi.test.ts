import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createMultiFloorSampleOfficeProject } from '../../data/templates';
import { ExportService } from '../../services/export/exportService';
import { migrateAndValidateProject } from '../projectStorage';
import { authenticateClient } from '../../server/export/exportHtmlAuth';
import { loadExportApiConfig, parseApiClients, parseLooseJsonObject, sha256Hex } from '../../server/export/exportHtmlConfig';
import { handleExportHtmlRequest } from '../../server/export/exportHtmlController';
import type { ExportControllerDeps, ExportHttpResponse } from '../../server/export/exportHtmlController';
import {
  asciiFallbackFilename,
  buildContentDisposition,
  buildDownloadFilename,
  generateRequestId,
  REQUEST_ID_PATTERN
} from '../../server/export/exportHtmlFilename';
import { computeIdempotencyScope, computePayloadHash, parseIdempotencyKey, stableStringify } from '../../server/export/exportHtmlIdempotency';
import { acquireExportSlot, resetExportRateLimiter } from '../../server/export/exportHtmlRateLimit';
import { ExportApiError } from '../../server/export/exportHtmlTypes';
import type {
  ApiLogRecord,
  DriveFileResult,
  ExportApiConfig,
  ExportDriveStorage,
  ExportLogStorage,
  ExportManifest,
  StoredManifest,
  UploadFileInput
} from '../../server/export/exportHtmlTypes';
import { exceedsJsonDepth, parseExportRequest, parseMetadata, parseOptions } from '../../server/export/exportHtmlValidator';
import {
  GoogleTokenProvider,
  parseServiceAccountCredentials,
  signServiceAccountJwt
} from '../../server/google/googleAuth';
import { GoogleApiError, mapGoogleError, withRetry } from '../../server/google/googleErrorHandler';
import { GoogleDriveService, driveQuote } from '../../server/google/googleDriveService';
import { API_LOG_COLUMNS, GoogleSheetsService, recordToRow } from '../../server/google/googleSheetsService';
import { loadGoogleStorageConfig } from '../../server/google/googleStorageConfig';
import type { GoogleStorageConfig } from '../../server/google/googleStorageConfig';
import { runStandaloneSuite } from './testHarness';
import type { TestFn } from './testHarness';

const API_KEY = 'test-key-ODOO-0123456789abcdef';
const OTHER_KEY = 'test-key-PYTHON-0123456789abcdef';

function makeConfig(over: Partial<ExportApiConfig> = {}): ExportApiConfig {
  return {
    enabled: true,
    storageMode: 'google',
    clients: parseApiClients(
      JSON.stringify({
        ODOO_PRODUCTION: API_KEY,
        PYTHON_AUTOMATION: { key: OTHER_KEY, allowedScopes: ['2d'], rateLimit: 5 },
        LOCKED: { key: 'locked-key-0123456789abcdef', enabled: false }
      }),
      30
    ),
    maxBodyBytes: 10 * 1024 * 1024,
    maxHtmlBytes: 40 * 1024 * 1024,
    defaultRateLimit: 30,
    maxConcurrent: 4,
    timeoutMs: 20_000,
    apiVersion: '1.0.0',
    exporterVersion: '3.1.1',
    ...over
  };
}

// ---------------- Fake Drive / Sheets trong bộ nhớ ----------------

class FakeDrive implements ExportDriveStorage {
  files = new Map<string, { meta: DriveFileResult; content: string }>();
  manifests = new Map<string, StoredManifest>();
  uploads: Array<'json' | 'html'> = [];
  failHtmlUploads = 0;
  failJsonUploads = 0;
  private seq = 0;

  private tick() {
    this.seq += 1;
    return this.seq;
  }
  private async yieldOnce() {
    await Promise.resolve();
    await Promise.resolve();
  }

  private store(role: 'source_json' | 'exported_html', input: UploadFileInput): DriveFileResult {
    const id = `${role === 'source_json' ? 'JSON' : 'HTML'}_FILE_${String(this.tick()).padStart(6, '0')}_abcdef`;
    const meta: DriveFileResult = {
      id,
      name: input.filename,
      mimeType: role === 'source_json' ? 'application/json' : 'text/html',
      appProperties: { requestId: input.requestId, fileRole: role, projectId: input.projectId || '' }
    };
    this.files.set(id, { meta, content: input.content });
    return meta;
  }

  async uploadJson(input: UploadFileInput) {
    await this.yieldOnce();
    if (this.failJsonUploads > 0) {
      this.failJsonUploads -= 1;
      throw new GoogleApiError('upload JSON', 503);
    }
    this.uploads.push('json');
    return this.store('source_json', input);
  }
  async uploadHtml(input: UploadFileInput) {
    await this.yieldOnce();
    if (this.failHtmlUploads > 0) {
      this.failHtmlUploads -= 1;
      throw new GoogleApiError('upload HTML', 503);
    }
    this.uploads.push('html');
    return this.store('exported_html', input);
  }
  async findByRequestId(requestId: string) {
    await this.yieldOnce();
    return [...this.files.values()].filter(f => f.meta.appProperties?.requestId === requestId).map(f => f.meta);
  }
  async downloadFile(fileId: string) {
    await this.yieldOnce();
    const f = this.files.get(fileId);
    if (!f) throw new GoogleApiError('tải file', 404);
    return f.content;
  }
  async createManifest(manifest: ExportManifest) {
    await this.yieldOnce();
    const fileId = `MANIFEST_${String(this.tick()).padStart(6, '0')}_abcdef`;
    const stored: StoredManifest = { fileId, createdTime: String(this.seq).padStart(10, '0'), manifest: structuredClone(manifest) };
    this.manifests.set(fileId, stored);
    return stored;
  }
  async updateManifest(fileId: string, manifest: ExportManifest) {
    await this.yieldOnce();
    const cur = this.manifests.get(fileId);
    if (!cur) throw new GoogleApiError('cập nhật manifest', 404);
    cur.manifest = structuredClone(manifest);
  }
  async getManifest(requestId: string) {
    return [...this.manifests.values()].find(m => m.manifest.requestId === requestId) ?? null;
  }
  async findManifestsByIdempotencyScope(scope: string) {
    await this.yieldOnce();
    return [...this.manifests.values()]
      .filter(m => m.manifest.idempotencyScope === scope)
      .sort((a, b) => (a.createdTime || '').localeCompare(b.createdTime || ''))
      .map(m => ({ ...m, manifest: structuredClone(m.manifest) }));
  }
  async deleteManifest(fileId: string) {
    await this.yieldOnce();
    this.manifests.delete(fileId);
  }
  filesByRole(role: string) {
    return [...this.files.values()].filter(f => f.meta.appProperties?.fileRole === role);
  }
}

class FakeSheets implements ExportLogStorage {
  rows = new Map<string, ApiLogRecord>();
  failures = 0;
  async appendLog(record: ApiLogRecord) {
    await Promise.resolve();
    if (this.failures > 0) {
      this.failures -= 1;
      throw new GoogleApiError('ghi log', 503);
    }
    this.rows.set(record.request_id, { ...record });
  }
  async findByRequestId(requestId: string) {
    return this.rows.get(requestId) ?? null;
  }
  async updateLogStatus(requestId: string, patch: Partial<ApiLogRecord>) {
    const cur = this.rows.get(requestId);
    if (cur) this.rows.set(requestId, { ...cur, ...patch });
  }
}

interface Harness {
  drive: FakeDrive;
  sheets: FakeSheets;
  deps: ExportControllerDeps;
  logs: Array<Record<string, unknown>>;
}

function makeHarness(over: Partial<ExportControllerDeps> & { config?: ExportApiConfig } = {}): Harness {
  const drive = new FakeDrive();
  const sheets = new FakeSheets();
  const logs: Array<Record<string, unknown>> = [];
  const deps: ExportControllerDeps = {
    config: makeConfig(),
    getStorage: () => ({ ok: true, drive, sheets }),
    retry: { attempts: 2, baseDelayMs: 1, sleep: async () => undefined },
    log: e => logs.push(e),
    ...over
  };
  return { drive, sheets, deps, logs };
}

function makeProject(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(createMultiFloorSampleOfficeProject())) as Record<string, unknown>;
}

function post(
  envelope: unknown,
  headers: Record<string, string> = {},
  mode: 'raw' | 'parsed' = 'raw'
) {
  const base: Record<string, string> = {
    authorization: `Bearer ${API_KEY}`,
    'content-type': 'application/json',
    ...headers
  };
  return mode === 'raw'
    ? { method: 'POST', headers: base, rawBody: Buffer.from(JSON.stringify(envelope), 'utf8') }
    : { method: 'POST', headers: base, parsedBody: envelope };
}

function errBody(res: ExportHttpResponse) {
  return JSON.parse(res.body) as { success: boolean; request_id: string; error_code: string; message: string; details: string[] };
}

const GOOGLE_CFG: GoogleStorageConfig = {
  serviceAccountBase64: 'x',
  rootFolderId: 'ROOT_FOLDER_ID_0001',
  spreadsheetId: 'SPREADSHEET_ID_00000001',
  worksheetName: 'API_LOG',
  drivePrivate: true
};

function jsonRes(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

export async function runExportHtmlApiTests(runTest: TestFn): Promise<void> {
  // ===================== Unit: cấu hình & xác thực =====================
  await runTest('ExportAPI config: parse API keys (plain, sha256:, object), bỏ khóa yếu/ID sai', () => {
    const hash = sha256Hex('another-long-secret-key-123');
    const clients = parseApiClients(
      JSON.stringify({
        A: 'short',
        B: 'plain-secret-key-0123456789',
        C: `sha256:${hash}`,
        D: { key: 'object-secret-key-0123456789', enabled: false, rateLimit: 7, allowedScopes: ['2d', 'bogus'] },
        'bad id!': 'plain-secret-key-0123456789'
      }),
      30
    );
    assert.deepEqual(clients.map(c => c.clientId).sort(), ['B', 'C', 'D']);
    assert.equal(clients.find(c => c.clientId === 'C')!.apiKeyHash, hash);
    const d = clients.find(c => c.clientId === 'D')!;
    assert.equal(d.enabled, false);
    assert.equal(d.rateLimit, 7);
    assert.deepEqual(d.allowedScopes, ['2d']);
    assert.ok(clients.every(c => /^[a-f0-9]{64}$/.test(c.apiKeyHash)), 'chỉ giữ hash, không giữ khóa gốc');
    assert.deepEqual(parseApiClients('not json', 30), []);
    const cfg = loadExportApiConfig({ EXPORT_API_ENABLED: 'true', VERCEL: '1' } as NodeJS.ProcessEnv);
    assert.equal(cfg.enabled, true);
    assert.equal(cfg.maxBodyBytes, 10 * 1024 * 1024);
    assert.ok(cfg.maxResponseBytes && cfg.maxResponseBytes < 4.5 * 1024 * 1024);
    assert.equal(loadExportApiConfig({} as NodeJS.ProcessEnv).enabled, false);
  });

  await runTest('ExportAPI auth: 401 khi thiếu/sai khóa, 403 khi bị khóa, khớp đúng client', () => {
    const { clients } = makeConfig();
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return (e as ExportApiError).status;
      }
      return 0;
    };
    assert.equal(code(() => authenticateClient(undefined, clients)), 401);
    assert.equal(code(() => authenticateClient('Basic abc', clients)), 401);
    assert.equal(code(() => authenticateClient('Bearer wrong-key-0123456789abcdef', clients)), 401);
    assert.equal(code(() => authenticateClient('Bearer locked-key-0123456789abcdef', clients)), 403);
    assert.equal(authenticateClient(`Bearer ${API_KEY}`, clients).clientId, 'ODOO_PRODUCTION');
    assert.equal(authenticateClient(`bearer ${OTHER_KEY}`, clients).clientId, 'PYTHON_AUTOMATION');
  });

  await runTest('ExportAPI rate limit: chặn khi vượt số request/phút và số request đồng thời', () => {
    resetExportRateLimiter();
    const releases = [1, 2, 3].map(() => acquireExportSlot('X', 3, 10, 1000));
    assert.throws(() => acquireExportSlot('X', 3, 10, 2000), (e: unknown) => (e as ExportApiError).code === 'RATE_LIMITED');
    releases.forEach(r => r());
    acquireExportSlot('X', 3, 10, 1000 + 61_000)(); // cửa sổ đã trượt qua
    resetExportRateLimiter();
    const a = acquireExportSlot('Y', 100, 1, 1000);
    assert.throws(() => acquireExportSlot('Y', 100, 1, 1001), (e: unknown) => (e as ExportApiError).status === 429);
    a();
    acquireExportSlot('Y', 100, 1, 1002)();
    resetExportRateLimiter();
  });

  // ===================== Unit: validate, tên file, hash =====================
  await runTest('ExportAPI validator: options mặc định, từ chối viewer3DRuntimeJs & giá trị sai, metadata whitelist', () => {
    assert.deepEqual(parseOptions(undefined), { contentScope: 'both', background3D: 'light', floorScope: 'all' });
    assert.equal(parseOptions({ contentScope: '3d', background3D: 'dark', floorScope: 'floor_1' }).floorScope, 'floor_1');
    for (const bad of [{ contentScope: '4d' }, { background3D: 'blue' }, { floorScope: '' }, { viewer3DRuntimeJs: 'alert(1)' }, 'x']) {
      assert.throws(() => parseOptions(bad), (e: unknown) => (e as ExportApiError).code === 'INVALID_REQUEST');
    }
    assert.deepEqual(parseMetadata({ source: 'ODOO', requestedBy: 'a\nb', extra: 'drop' }), {
      source: 'ODOO',
      requestedBy: 'a b',
      externalReference: undefined
    });
    for (const k of ['folderId', 'driveFileId', 'apiKey', 'email', 'localPath', 'credentials']) {
      assert.throws(() => parseMetadata({ [k]: 'x' }), (e: unknown) => (e as ExportApiError).code === 'INVALID_REQUEST', k);
    }
    let deep: unknown = 1;
    for (let i = 0; i < 80; i += 1) deep = { a: deep };
    assert.equal(exceedsJsonDepth(deep), true);
    assert.equal(exceedsJsonDepth({ a: { b: [1, 2] } }), false);
  });

  await runTest('ExportAPI filename: Request ID, tên Việt hóa, Content-Disposition an toàn', () => {
    assert.match(generateRequestId(new Date('2026-11-28T10:00:00Z')), /^REQ-20261128-[0-9A-F]{8}$/);
    assert.ok(REQUEST_ID_PATTERN.test(generateRequestId()));
    assert.notEqual(generateRequestId(), generateRequestId());
    assert.equal(buildDownloadFilename('Hệ thống mạng văn phòng', 'both'), 'Hệ_thống_mạng_văn_phòng_Viewer.html');
    assert.equal(buildDownloadFilename('A/../B\u0000:*?"<>|', '3d'), 'A_B_3D_Viewer.html');
    assert.equal(buildDownloadFilename(undefined, '2d'), 'HACHIHI_Project_Viewer.html');
    assert.equal(asciiFallbackFilename('Hệ_thống_Đà_Nẵng_Viewer.html'), 'He_thong_Da_Nang_Viewer.html');
    const cd = buildContentDisposition('Hệ_thống_Viewer.html');
    assert.ok(cd.startsWith('attachment; filename="He_thong_Viewer.html"; filename*=UTF-8\'\''));
    assert.ok(!/[\r\n]/.test(cd));
  });

  await runTest('ExportAPI idempotency: hash ổn định theo nội dung, scope theo client, key hợp lệ', () => {
    assert.equal(stableStringify({ b: 1, a: [2, { d: 1, c: 2 }] }), '{"a":[2,{"c":2,"d":1}],"b":1}');
    assert.equal(computePayloadHash({ a: 1, b: 2 }), computePayloadHash({ b: 2, a: 1 }));
    assert.notEqual(computePayloadHash({ a: 1 }), computePayloadHash({ a: 2 }));
    assert.notEqual(computeIdempotencyScope('A', 'k1'), computeIdempotencyScope('B', 'k1'));
    assert.equal(parseIdempotencyKey('ODOO-SO-2026-001-REV-01'), 'ODOO-SO-2026-001-REV-01');
    assert.equal(parseIdempotencyKey('   '), undefined);
    assert.throws(() => parseIdempotencyKey('bad key with spaces'), (e: unknown) => (e as ExportApiError).status === 400);
  });

  // ===================== Unit: Google =====================
  await runTest('ExportAPI Google config: yêu cầu root hoặc đủ 3 thư mục, validate định dạng', () => {
    const base = {
      GOOGLE_SERVICE_ACCOUNT_JSON_BASE64: 'abc',
      GOOGLE_SHEETS_SPREADSHEET_ID: 'SPREADSHEET_ID_00000001'
    } as NodeJS.ProcessEnv;
    assert.equal(loadGoogleStorageConfig(base).ok, false);
    const ok = loadGoogleStorageConfig({ ...base, GOOGLE_DRIVE_ROOT_FOLDER_ID: 'ROOT_FOLDER_ID_0001' });
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.config.worksheetName, 'API_LOG');
    assert.equal(
      loadGoogleStorageConfig({
        ...base,
        GOOGLE_DRIVE_JSON_FOLDER_ID: 'JSON_FOLDER_ID_0001',
        GOOGLE_DRIVE_HTML_FOLDER_ID: 'HTML_FOLDER_ID_0001',
        GOOGLE_DRIVE_SYSTEM_FOLDER_ID: 'SYS_FOLDER_ID_00001'
      }).ok,
      true
    );
    assert.equal(loadGoogleStorageConfig({ ...base, GOOGLE_DRIVE_ROOT_FOLDER_ID: "x' or 1=1" }).ok, false);
    assert.equal(
      loadGoogleStorageConfig({ ...base, GOOGLE_DRIVE_ROOT_FOLDER_ID: 'ROOT_FOLDER_ID_0001', GOOGLE_DRIVE_PRIVATE: 'false' }).ok,
      false,
      'không hỗ trợ chế độ công khai'
    );
  });

  await runTest('ExportAPI Google auth: JWT RS256 hợp lệ, token_uri chỉ của Google, token được cache', async () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const creds = parseServiceAccountCredentials(
      Buffer.from(JSON.stringify({ client_email: 'svc@proj.iam.gserviceaccount.com', private_key: pem })).toString('base64')
    );
    const jwt = signServiceAccountJwt(creds, 1_800_000_000, 'admin@example.com');
    const [h, p, s] = jwt.split('.');
    assert.equal(JSON.parse(Buffer.from(h, 'base64url').toString()).alg, 'RS256');
    const claims = JSON.parse(Buffer.from(p, 'base64url').toString());
    assert.equal(claims.iss, 'svc@proj.iam.gserviceaccount.com');
    assert.equal(claims.sub, 'admin@example.com');
    assert.equal(claims.exp - claims.iat, 3600);
    assert.ok(String(claims.scope).includes('/auth/drive') && String(claims.scope).includes('/auth/spreadsheets'));
    assert.equal(crypto.createVerify('RSA-SHA256').update(`${h}.${p}`).verify(publicKey, Buffer.from(s, 'base64url')), true);

    assert.throws(() =>
      parseServiceAccountCredentials(
        Buffer.from(JSON.stringify({ client_email: 'a@b.c', private_key: pem, token_uri: 'https://evil.example.com/token' })).toString('base64')
      )
    );
    assert.throws(() => parseServiceAccountCredentials('###'));

    let calls = 0;
    const provider = new GoogleTokenProvider(creds, undefined, {
      now: () => 1_800_000_000_000,
      fetchFn: (async (_url: unknown, init?: RequestInit) => {
        calls += 1;
        assert.ok(String(init?.body).includes('grant_type=urn'));
        return jsonRes({ access_token: 'tok-123', expires_in: 3600 });
      }) as typeof fetch
    });
    const [t1, t2] = await Promise.all([provider.getAccessToken(), provider.getAccessToken()]);
    assert.equal(t1, 'tok-123');
    assert.equal(t2, 'tok-123');
    await provider.getAccessToken();
    assert.equal(calls, 1, 'chỉ gọi endpoint token một lần');
  });

  await runTest('ExportAPI Google errors: retry chỉ với lỗi tạm thời, map 502/503, không lộ chi tiết', async () => {
    let n = 0;
    const sleeps: number[] = [];
    const out = await withRetry(
      async () => {
        n += 1;
        if (n < 3) throw new GoogleApiError('x', 503);
        return 'ok';
      },
      { attempts: 3, baseDelayMs: 100, sleep: async ms => void sleeps.push(ms) }
    );
    assert.equal(out, 'ok');
    assert.equal(sleeps.length, 2);
    assert.ok(sleeps[1] >= 200, 'exponential backoff');
    let m = 0;
    await assert.rejects(
      withRetry(async () => {
        m += 1;
        throw new GoogleApiError('x', 403, 'forbidden');
      }, { sleep: async () => undefined }),
      GoogleApiError
    );
    assert.equal(m, 1, 'lỗi 4xx không retry');
    assert.equal(mapGoogleError(new GoogleApiError('upload', 403, 'quota')).code, 'GOOGLE_API_ERROR');
    assert.equal(mapGoogleError(new GoogleApiError('upload', 503)).code, 'STORAGE_UNAVAILABLE');
    assert.equal(mapGoogleError(new Error('boom')).status, 503);
    assert.ok(!JSON.stringify(mapGoogleError(new GoogleApiError('upload', 403, 'quota'))).includes('Bearer'));
  });

  await runTest('GoogleDriveService: tạo thư mục JSON_ARCHIVE/năm/tháng, appProperties, private, resumable cho file lớn', async () => {
    const calls: Array<{ url: string; method: string; body?: string; headers: Record<string, string> }> = [];
    let id = 0;
    const fetchFn = (async (url: string, init: RequestInit = {}) => {
      const method = init.method || 'GET';
      const body = init.body instanceof Uint8Array ? Buffer.from(init.body).toString('utf8') : (init.body as string | undefined);
      calls.push({ url: String(url), method, body, headers: (init.headers || {}) as Record<string, string> });
      if (String(url).includes('uploadType=resumable') && method === 'POST') {
        return new Response('{}', { status: 200, headers: { Location: 'https://www.googleapis.com/upload/session/abc' } });
      }
      if (String(url).includes('/upload/session/abc')) return jsonRes({ id: 'BIG_FILE', name: 'big.html' });
      if (String(url).includes('uploadType=multipart')) return jsonRes({ id: 'SMALL_FILE', name: 'x.json' });
      if (method === 'GET' && String(url).includes('/drive/v3/files?')) return jsonRes({ files: [] });
      if (method === 'POST' && String(url).includes('/drive/v3/files?')) return jsonRes({ id: `FOLDER_${(id += 1)}` });
      return jsonRes({});
    }) as typeof fetch;
    const drive = new GoogleDriveService(GOOGLE_CFG, { getAccessToken: async () => 'tok' }, {
      fetchFn,
      now: () => new Date('2026-11-28T10:00:00Z'),
      retry: { sleep: async () => undefined }
    });
    const small = await drive.uploadJson({
      requestId: 'REQ-20261128-0000000A',
      filename: 'REQ-20261128-0000000A_Project.json',
      content: '{"a":"Tiếng Việt"}',
      projectId: 'project-001',
      apiVersion: '1.0.0',
      exporterVersion: '3.1.1'
    });
    assert.equal(small.id, 'SMALL_FILE');
    const folderCreates = calls.filter(c => c.method === 'POST' && c.body?.includes('vnd.google-apps.folder'));
    assert.deepEqual(
      folderCreates.map(c => JSON.parse(c.body!).name),
      ['JSON_ARCHIVE', '2026', '11']
    );
    const upload = calls.find(c => c.url.includes('uploadType=multipart'))!;
    assert.ok(upload.url.includes('supportsAllDrives=true'));
    assert.ok(upload.body!.includes('"requestId":"REQ-20261128-0000000A"'));
    assert.ok(upload.body!.includes('"fileRole":"source_json"'));
    assert.ok(upload.body!.includes('"exporterVersion":"3.1.1"'));
    assert.ok(upload.body!.includes('Tiếng Việt'), 'UTF-8 được giữ nguyên');
    assert.ok(upload.headers.Authorization === 'Bearer tok');
    assert.ok(!calls.some(c => c.url.includes('/permissions')), 'không bao giờ tạo quyền công khai');

    const big = await drive.uploadHtml({
      requestId: 'REQ-20261128-0000000A',
      filename: 'big.html',
      content: '<!DOCTYPE html>' + 'x'.repeat(5 * 1024 * 1024) + '</html>',
      apiVersion: '1.0.0',
      exporterVersion: '3.1.1'
    });
    assert.equal(big.id, 'BIG_FILE');
    assert.ok(calls.some(c => c.url.includes('uploadType=resumable')));
    // thư mục năm/tháng được cache cho lần upload HTML kế tiếp -> chỉ tạo HTML_EXPORTS + 2 cấp mới
    assert.equal(driveQuote("a'b\\c"), "'a\\'b\\\\c'");
  });

  await runTest('GoogleSheetsService: tạo worksheet + tiêu đề, upsert theo request_id, chặn công thức', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    let sheetExists = false;
    let headerWritten = false;
    const rowsB: string[][] = [];
    const fetchFn = (async (url: string, init: RequestInit = {}) => {
      const u = decodeURIComponent(String(url));
      const method = init.method || 'GET';
      calls.push({ url: u, method, body: init.body as string | undefined });
      if (method === 'GET' && u.includes('?fields=sheets.properties.title')) {
        return jsonRes({ sheets: sheetExists ? [{ properties: { title: 'API_LOG' } }] : [{ properties: { title: 'Other' } }] });
      }
      if (u.endsWith(':batchUpdate')) {
        sheetExists = true;
        return jsonRes({});
      }
      if (method === 'GET' && u.includes("!A1:Y1")) return jsonRes(headerWritten ? { values: [['timestamp']] } : {});
      if (method === 'PUT' && u.includes("!A1:Y1")) {
        headerWritten = true;
        return jsonRes({});
      }
      if (method === 'GET' && u.includes('!B2:B')) return jsonRes({ values: rowsB });
      if (method === 'POST' && u.includes(':append')) {
        const rec = JSON.parse(init.body as string).values[0];
        rowsB.push([rec[1]]);
        return jsonRes({});
      }
      if (method === 'PUT') return jsonRes({});
      return jsonRes({});
    }) as typeof fetch;
    const sheets = new GoogleSheetsService(GOOGLE_CFG, { getAccessToken: async () => 'tok' }, { fetchFn, retry: { sleep: async () => undefined } });
    const rec = (over: Partial<ApiLogRecord> = {}): ApiLogRecord => ({
      timestamp: '2026-11-28T10:15:00.000Z',
      request_id: 'REQ-20261128-0000000A',
      idempotency_key: '',
      client_id: 'ODOO_PRODUCTION',
      project_id: 'p1',
      project_name: '=HYPERLINK("http://evil")',
      requested_by: '',
      source: 'ODOO',
      json_filename: 'a.json',
      json_drive_file_id: 'J',
      html_filename: 'a.html',
      html_drive_file_id: 'H',
      html_scope: 'both',
      background_3d: 'light',
      floor_scope: 'all',
      payload_size_bytes: 123,
      html_size_bytes: 456,
      duration_ms: 4250,
      status: 'COMPLETED',
      error_code: '',
      error_message: '',
      exporter_version: '3.1.1',
      api_version: '1.0.0',
      retry_count: 0,
      log_sync_status: 'SYNCED',
      ...over
    });
    assert.equal(API_LOG_COLUMNS.length, 25);
    assert.equal(API_LOG_COLUMNS[1], 'request_id');
    assert.equal(API_LOG_COLUMNS[24], 'log_sync_status');
    assert.equal(recordToRow(rec())[5], "'=HYPERLINK(\"http://evil\")", 'công thức bị vô hiệu hóa');

    await sheets.appendLog(rec());
    assert.ok(calls.some(c => c.url.endsWith(':batchUpdate') && c.body!.includes('addSheet')), 'tạo worksheet nếu thiếu');
    assert.ok(headerWritten, 'ghi hàng tiêu đề');
    const appended = calls.filter(c => c.method === 'POST' && c.url.includes(':append'));
    assert.equal(appended.length, 1);
    assert.ok(appended[0].url.includes('valueInputOption=RAW'));

    await sheets.appendLog(rec({ status: 'COMPLETED', retry_count: 1 })); // cùng request_id -> cập nhật
    assert.equal(calls.filter(c => c.method === 'POST' && c.url.includes(':append')).length, 1, 'không append trùng');
    const update = calls.find(c => c.method === 'PUT' && c.url.includes("!A2:Y2"));
    assert.ok(update, 'cập nhật đúng dòng tìm được theo request_id');
    await sheets.appendLog(rec({ request_id: 'REQ-20261128-0000000B' }));
    assert.equal(calls.filter(c => c.method === 'POST' && c.url.includes(':append')).length, 2);
  });

  // ===================== Integration: controller + service + exporter thật =====================
  await runTest('ExportAPI: JSON hợp lệ -> 200 HTML trực tiếp, JSON gốc + HTML lên Drive, 1 dòng Sheets', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    const envelope = {
      project: makeProject(),
      options: { contentScope: 'both', background3D: 'dark', floorScope: 'all' },
      metadata: { source: 'ODOO', requestedBy: 'automation', externalReference: 'SO-2026-001' }
    };
    const req = post(envelope);
    const res = await handleExportHtmlRequest(req, h.deps);
    assert.equal(res.status, 200, res.body.slice(0, 300));
    assert.match(res.headers['Content-Type'], /^text\/html; charset=utf-8$/);
    assert.match(res.headers['X-Request-ID'], REQUEST_ID_PATTERN);
    assert.equal(res.headers['X-Export-Status'], 'completed');
    assert.equal(res.headers['Cache-Control'], 'no-store');
    assert.equal(res.headers['X-Content-Type-Options'], 'nosniff');
    assert.match(res.headers['Content-Disposition'], /^attachment; filename="[\x20-\x7e]+"; filename\*=UTF-8''/);
    assert.match(res.body, /^<!doctype html/i);
    assert.ok(res.body.includes('window.HachihiProjectData'), 'có Floor Navigation / dữ liệu tầng từ ExportService');
    assert.ok(res.body.includes('HachihiViewer3D'), 'nhúng runtime 3D');
    assert.ok(!res.body.includes(API_KEY));

    // Tương đương exporter của web: cùng project đã migrate + cùng options
    const migrated = migrateAndValidateProject(envelope.project);
    assert.ok(migrated.ok);
    if (migrated.ok) {
      const webHtml = await ExportService.generateHtmlViewerString(migrated.project, {
        contentScope: 'both',
        background3D: 'dark',
        floorScope: 'all'
      });
      assert.equal(res.body, webHtml, 'HTML từ API phải trùng HTML do exporter hiện tại tạo ra');
    }

    // Drive
    const jsonFiles = h.drive.filesByRole('source_json');
    const htmlFiles = h.drive.filesByRole('exported_html');
    assert.equal(jsonFiles.length, 1);
    assert.equal(htmlFiles.length, 1);
    assert.equal(htmlFiles[0].content, res.body, 'lưu đúng chuỗi HTML trả về');
    assert.equal(jsonFiles[0].content, (req.rawBody as Buffer).toString('utf8'), 'JSON gốc lưu nguyên văn (chưa migrate)');
    assert.deepEqual(JSON.parse(jsonFiles[0].content).project, envelope.project);
    assert.equal(jsonFiles[0].meta.appProperties?.requestId, res.headers['X-Request-ID']);
    assert.equal(res.headers['X-Drive-JSON-File-ID'], jsonFiles[0].meta.id);
    assert.equal(res.headers['X-Drive-HTML-File-ID'], htmlFiles[0].meta.id);
    assert.match(jsonFiles[0].meta.name, /^REQ-\d{8}-[0-9A-F]{8}_Project\.json$/);
    assert.match(htmlFiles[0].meta.name, /_Viewer\.html$/);

    // Sheets: đúng 1 dòng
    assert.equal(h.sheets.rows.size, 1);
    const row = [...h.sheets.rows.values()][0];
    assert.equal(row.status, 'COMPLETED');
    assert.equal(row.client_id, 'ODOO_PRODUCTION');
    assert.equal(row.source, 'ODOO');
    assert.equal(row.background_3d, 'dark');
    assert.equal(row.json_drive_file_id, jsonFiles[0].meta.id);
    assert.equal(row.html_drive_file_id, htmlFiles[0].meta.id);
    assert.equal(row.html_size_bytes, Buffer.byteLength(res.body));
    assert.equal(row.payload_size_bytes, (req.rawBody as Buffer).length);
    assert.ok(!JSON.stringify(row).includes(API_KEY));
    // manifest hoàn tất
    const m = [...h.drive.manifests.values()][0].manifest;
    assert.equal(m.status, 'COMPLETED');
    assert.equal(m.sheetsLogged, true);
    // log máy chủ không chứa JSON/HTML/khóa
    const logText = JSON.stringify(h.logs);
    assert.ok(!logText.includes(API_KEY) && !/<!doctype/i.test(logText));
  });

  await runTest('ExportAPI: contentScope 2d/3d/both và floorScope all/active/floorId đều xuất được', async () => {
    resetExportRateLimiter();
    const project = makeProject();
    const floors = project.floors as Array<{ id: string }>;
    assert.ok(floors.length >= 2, 'fixture nhiều tầng');
    const cases: Array<[string, string, RegExp]> = [
      ['2d', 'all', /_Viewer\.html"/],
      ['3d', 'active', /_3D_Viewer\.html"/],
      ['both', floors[1].id, /_Viewer\.html"/]
    ];
    for (const [contentScope, floorScope, nameRe] of cases) {
      const h = makeHarness();
      const res = await handleExportHtmlRequest(post({ project, options: { contentScope, floorScope } }), h.deps);
      assert.equal(res.status, 200, `${contentScope}/${floorScope}: ${res.body.slice(0, 200)}`);
      assert.match(res.headers['Content-Disposition'], nameRe);
      assert.ok(res.body.includes('window.HachihiProjectData'));
    }
  });

  await runTest('ExportAPI: nhận body đã parse (kiểu Vercel) và vẫn lưu JSON + xuất HTML', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    const project = makeProject();
    const res = await handleExportHtmlRequest(post({ project }, {}, 'parsed'), h.deps);
    assert.equal(res.status, 200, res.body.slice(0, 200));
    const saved = JSON.parse(h.drive.filesByRole('source_json')[0].content);
    assert.deepEqual(saved.project, project, 'giữ nguyên cấu trúc và giá trị JSON gốc');
  });

  await runTest('ExportAPI: lỗi 401/403/404/405/413/415/400/422 đúng mã và không lộ bí mật', async () => {
    resetExportRateLimiter();
    const envelope = { project: makeProject() };
    const run = async (req: Parameters<typeof handleExportHtmlRequest>[0], deps?: Partial<ExportControllerDeps>) => {
      const h = makeHarness(deps);
      const res = await handleExportHtmlRequest(req, h.deps);
      return { res, h };
    };

    let r = await run(post(envelope, { authorization: 'Bearer nope-nope-nope-nope-nope' }));
    assert.equal(r.res.status, 401);
    assert.equal(errBody(r.res).error_code, 'UNAUTHORIZED');
    assert.equal(r.h.sheets.rows.size, 0, 'không ghi log cho request chưa xác thực');
    assert.equal(r.h.drive.files.size, 0);
    assert.match(r.res.headers['X-Request-ID'], REQUEST_ID_PATTERN);

    r = await run(post(envelope, { authorization: 'Bearer locked-key-0123456789abcdef' }));
    assert.equal(r.res.status, 403);

    // Client chỉ được phép 2d nhưng contentScope mặc định là both -> 403
    r = await run(post(envelope, { authorization: `Bearer ${OTHER_KEY}` }));
    assert.equal(r.res.status, 403);
    r = await run(post({ ...envelope, options: { contentScope: '2d' } }, { authorization: `Bearer ${OTHER_KEY}` }));
    assert.equal(r.res.status, 200, r.res.body.slice(0, 200));

    r = await run({ method: 'GET', headers: { authorization: `Bearer ${API_KEY}` } });
    assert.equal(r.res.status, 405);

    r = await run(post(envelope), { config: makeConfig({ enabled: false }) });
    assert.equal(r.res.status, 404);
    assert.equal(errBody(r.res).error_code, 'API_DISABLED');

    r = await run(post(envelope, { 'content-type': 'text/plain' }));
    assert.equal(r.res.status, 415);

    r = await run(post(envelope), { config: makeConfig({ maxBodyBytes: 1000 }) });
    assert.equal(r.res.status, 413);
    assert.equal(errBody(r.res).error_code, 'PAYLOAD_TOO_LARGE');
    assert.equal(r.h.sheets.rows.size, 1, 'lỗi sau xác thực được ghi nhật ký');
    assert.equal([...r.h.sheets.rows.values()][0].status, 'FAILED');
    assert.equal([...r.h.sheets.rows.values()][0].error_code, 'PAYLOAD_TOO_LARGE');

    r = await run({ method: 'POST', headers: { authorization: `Bearer ${API_KEY}`, 'content-type': 'application/json' }, rawBody: Buffer.from('{not json') });
    assert.equal(r.res.status, 400);
    r = await run(post({ options: {} }));
    assert.equal(r.res.status, 400, 'thiếu project');
    r = await run(post({ project: makeProject(), options: { viewer3DRuntimeJs: 'alert(1)' } }));
    assert.equal(r.res.status, 400, 'client không được truyền viewer3DRuntimeJs');
    r = await run(post({ project: makeProject(), metadata: { folderId: 'abc' } }));
    assert.equal(r.res.status, 400, 'client không được truyền folder Drive');

    const noAssets = makeProject();
    delete noAssets.assets;
    r = await run(post({ project: noAssets }));
    assert.equal(r.res.status, 422);
    let body = errBody(r.res);
    assert.equal(body.success, false);
    assert.equal(body.error_code, 'INVALID_PROJECT');
    assert.ok(body.details.some(d => d.includes('assets')));
    assert.equal(r.h.drive.files.size, 0, 'không upload khi JSON không hợp lệ');
    assert.equal([...r.h.sheets.rows.values()][0].error_code, 'INVALID_PROJECT');
    assert.match(r.res.headers['Content-Type'], /application\/json/);
    assert.ok(!r.res.body.includes('at ') || !r.res.body.includes('.ts:'), 'không trả stack trace');

    const noNodes = makeProject();
    delete noNodes.nodes;
    r = await run(post({ project: noNodes }));
    assert.equal(r.res.status, 422);

    r = await run(post({ project: makeProject(), options: { floorScope: 'khong-ton-tai' } }));
    assert.equal(r.res.status, 404);
    assert.equal(errBody(r.res).error_code, 'FLOOR_NOT_FOUND');
    assert.equal(r.h.drive.files.size, 0);
    body = errBody(r.res);
    assert.ok(!body.message.includes(API_KEY));
  });

  await runTest('ExportAPI: rate limit theo client trả 429 + Retry-After', async () => {
    resetExportRateLimiter();
    const envelope = { project: makeProject(), options: { contentScope: '2d' } };
    const h = makeHarness();
    const headers = { authorization: `Bearer ${OTHER_KEY}` }; // rateLimit = 5/phút
    for (let i = 0; i < 5; i += 1) {
      const ok = await handleExportHtmlRequest(post(envelope, headers), h.deps);
      assert.equal(ok.status, 200, ok.body.slice(0, 200));
    }
    const limited = await handleExportHtmlRequest(post(envelope, headers), h.deps);
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers['Retry-After']) >= 1);
    // client khác không bị ảnh hưởng
    const other = await handleExportHtmlRequest(post(envelope), h.deps);
    assert.equal(other.status, 200);
    resetExportRateLimiter();
  });

  await runTest('ExportAPI bảo mật: dữ liệu <script>/event handler trong dự án không phá vỡ HTML Viewer', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    const project = makeProject();
    const evil = '</script><script>alert(1)</script><img src=x onerror=alert(2)>';
    project.name = evil;
    project.author = evil;
    const res = await handleExportHtmlRequest(post({ project, options: { contentScope: '2d' } }), h.deps);
    assert.equal(res.status, 200, res.body.slice(0, 200));
    assert.ok(!res.body.includes('</script><script>alert(1)</script>'), 'chuỗi script thô không được xuất hiện nguyên văn');
    assert.ok(!res.body.includes('<img src=x onerror=alert(2)>'));
    assert.ok(!res.headers['Content-Disposition'].includes('<'));
    assert.ok(!/[<>"]/.test(h.drive.filesByRole('exported_html')[0].meta.name));
  });

  // ===================== Idempotency & phục hồi một phần =====================
  await runTest('ExportAPI idempotency: retry cùng key+payload không tạo file/dòng log trùng, trả lại cùng HTML', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    const envelope = { project: makeProject(), options: { contentScope: '2d' } };
    const headers = { 'idempotency-key': 'ODOO-SO-2026-001-REV-01' };
    const first = await handleExportHtmlRequest(post(envelope, headers), h.deps);
    assert.equal(first.status, 200, first.body.slice(0, 200));
    const uploadsAfterFirst = h.drive.uploads.length;
    const second = await handleExportHtmlRequest(post(envelope, headers), h.deps);
    assert.equal(second.status, 200);
    assert.equal(second.headers['X-Idempotent-Replay'], 'true');
    assert.equal(second.headers['X-Request-ID'], first.headers['X-Request-ID']);
    assert.equal(second.headers['X-Drive-HTML-File-ID'], first.headers['X-Drive-HTML-File-ID']);
    assert.equal(second.body, first.body);
    assert.equal(h.drive.uploads.length, uploadsAfterFirst, 'không upload thêm file');
    assert.equal(h.drive.manifests.size, 1);
    assert.equal(h.sheets.rows.size, 1);

    // Cùng key nhưng payload khác -> 409
    const changed = await handleExportHtmlRequest(
      post({ project: { ...(envelope.project as object), name: 'Tên khác' }, options: { contentScope: '2d' } }, headers),
      h.deps
    );
    assert.equal(changed.status, 409);
    assert.equal(errBody(changed).error_code, 'IDEMPOTENCY_CONFLICT');
    // Cùng key nhưng client khác -> phạm vi riêng, không đụng nhau
    const otherClient = await handleExportHtmlRequest(
      post(envelope, { ...headers, authorization: `Bearer ${OTHER_KEY}` }),
      h.deps
    );
    assert.equal(otherClient.status, 200);
    assert.notEqual(otherClient.headers['X-Request-ID'], first.headers['X-Request-ID']);
    resetExportRateLimiter();
  });

  await runTest('ExportAPI trường hợp A: exporter lỗi -> 500 EXPORT_FAILED, không upload, ghi log FAILED', async () => {
    resetExportRateLimiter();
    const h = makeHarness({
      generateHtml: async () => {
        throw new Error('sensitive internal stack /srv/app/secret.ts:12');
      }
    });
    const res = await handleExportHtmlRequest(post({ project: makeProject() }), h.deps);
    assert.equal(res.status, 500);
    assert.equal(errBody(res).error_code, 'EXPORT_FAILED');
    assert.ok(!res.body.includes('secret.ts'), 'không lộ stack trace');
    assert.equal(h.drive.uploads.length, 0);
    assert.equal(h.sheets.rows.size, 1);
    assert.equal([...h.sheets.rows.values()][0].status, 'FAILED');
    assert.equal([...h.drive.manifests.values()][0].manifest.status, 'FAILED');
  });

  await runTest('ExportAPI trường hợp B: JSON lên Drive nhưng HTML lỗi -> 503 PARTIAL_STORAGE, retry chỉ upload HTML', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    h.drive.failHtmlUploads = 1;
    const envelope = { project: makeProject(), options: { contentScope: '2d' } };
    const headers = { 'idempotency-key': 'KEY-B-1' };
    const first = await handleExportHtmlRequest(post(envelope, headers), h.deps);
    assert.equal(first.status, 503);
    assert.equal(errBody(first).error_code, 'STORAGE_UNAVAILABLE');
    assert.equal(h.drive.filesByRole('source_json').length, 1, 'giữ JSON gốc để phục hồi');
    assert.equal(h.drive.filesByRole('exported_html').length, 0);
    const m1 = [...h.drive.manifests.values()][0].manifest;
    assert.equal(m1.status, 'PARTIAL_STORAGE');
    assert.equal([...h.sheets.rows.values()][0].status, 'PARTIAL_STORAGE');

    const second = await handleExportHtmlRequest(post(envelope, headers), h.deps);
    assert.equal(second.status, 200, second.body.slice(0, 200));
    assert.equal(second.headers['X-Request-ID'], first.headers['X-Request-ID'], 'tiếp tục cùng request');
    assert.equal(h.drive.filesByRole('source_json').length, 1, 'không tạo JSON trùng');
    assert.equal(h.drive.filesByRole('exported_html').length, 1);
    assert.equal(h.sheets.rows.size, 1, 'vẫn một dòng log logic');
    assert.equal([...h.sheets.rows.values()][0].status, 'COMPLETED');
    assert.equal([...h.sheets.rows.values()][0].retry_count, 1);
    assert.equal([...h.drive.manifests.values()][0].manifest.status, 'COMPLETED');
  });

  await runTest('ExportAPI trường hợp C: Drive xong nhưng Sheets lỗi -> 503 PENDING_LOG, retry chỉ ghi lại log', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    h.sheets.failures = 99;
    const envelope = { project: makeProject(), options: { contentScope: '2d' } };
    const headers = { 'idempotency-key': 'KEY-C-1' };
    const first = await handleExportHtmlRequest(post(envelope, headers), h.deps);
    assert.equal(first.status, 503, 'không báo hoàn tất khi chưa ghi được nhật ký');
    assert.ok(!/^<!doctype/i.test(first.body));
    assert.equal(h.drive.filesByRole('source_json').length, 1, 'không xóa file Drive');
    assert.equal(h.drive.filesByRole('exported_html').length, 1);
    assert.equal([...h.drive.manifests.values()][0].manifest.status, 'PENDING_LOG');
    assert.equal(h.sheets.rows.size, 0);
    const uploadsBefore = h.drive.uploads.length;

    h.sheets.failures = 0;
    const second = await handleExportHtmlRequest(post(envelope, headers), h.deps);
    assert.equal(second.status, 200, second.body.slice(0, 200));
    assert.equal(h.drive.uploads.length, uploadsBefore, 'không tạo lại file Drive khi retry');
    assert.equal(h.sheets.rows.size, 1);
    assert.equal([...h.sheets.rows.values()][0].status, 'COMPLETED');
    assert.equal([...h.drive.manifests.values()][0].manifest.status, 'COMPLETED');
    assert.equal(
      second.body,
      h.drive.filesByRole('exported_html')[0].content,
      'HTML trả về lấy từ file đã lưu, không xuất lại'
    );
  });

  await runTest('ExportAPI retry nội bộ: Sheets lỗi thoáng qua được retry trong cùng request và vẫn thành công', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    h.sheets.failures = 1; // withRetry attempts = 2 -> lần 2 thành công
    const res = await handleExportHtmlRequest(post({ project: makeProject(), options: { contentScope: '2d' } }), h.deps);
    assert.equal(res.status, 200, res.body.slice(0, 200));
    assert.equal(h.sheets.rows.size, 1);
  });

  await runTest('ExportAPI đồng thời: hai request cùng Idempotency-Key chỉ một bên được xử lý', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    const envelope = { project: makeProject(), options: { contentScope: '2d' } };
    const headers = { 'idempotency-key': 'KEY-RACE-1' };
    const [a, b] = await Promise.all([
      handleExportHtmlRequest(post(envelope, headers), h.deps),
      handleExportHtmlRequest(post(envelope, headers), h.deps)
    ]);
    const statuses = [a.status, b.status].sort();
    assert.deepEqual(statuses, [200, 409], `kết quả: ${statuses}`);
    const loser = a.status === 409 ? a : b;
    assert.equal(errBody(loser).error_code, 'REQUEST_IN_PROGRESS');
    assert.equal(h.drive.filesByRole('source_json').length, 1);
    assert.equal(h.drive.filesByRole('exported_html').length, 1);
    assert.equal(h.drive.manifests.size, 1, 'manifest trùng được dọn');
    assert.equal(h.sheets.rows.size, 1);
    resetExportRateLimiter();
  });

  await runTest('ExportAPI: request đang xử lý (lease còn hạn) -> 409; lease hết hạn -> tiếp tục xử lý', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    const envelope = { project: makeProject(), options: { contentScope: '2d' } };
    const headers = { 'idempotency-key': 'KEY-LEASE-1' };
    await handleExportHtmlRequest(post(envelope, headers), h.deps); // tạo manifest + hoàn tất
    const stored = [...h.drive.manifests.values()][0];
    const base = stored.manifest;
    // giả lập một lần xử lý bị treo giữa chừng
    stored.manifest = { ...base, status: 'IN_PROGRESS', sheetsLogged: false, updatedAt: new Date().toISOString() };
    const busy = await handleExportHtmlRequest(post(envelope, headers), h.deps);
    assert.equal(busy.status, 409);
    assert.equal(errBody(busy).error_code, 'REQUEST_IN_PROGRESS');
    assert.ok(Number(busy.headers['Retry-After']) > 0);

    stored.manifest = { ...stored.manifest, updatedAt: new Date(Date.now() - 10 * 60_000).toISOString() };
    const resumed = await handleExportHtmlRequest(post(envelope, headers), h.deps);
    assert.equal(resumed.status, 200, resumed.body.slice(0, 200));
    assert.equal(h.drive.uploads.length, 2, 'dùng lại file đã có, không upload lại');
    resetExportRateLimiter();
  });

  await runTest('ExportAPI: quá thời gian xử lý -> 504 EXPORT_TIMEOUT', async () => {
    resetExportRateLimiter();
    const h = makeHarness({
      config: makeConfig({ timeoutMs: 1000 }),
      generateHtml: () => new Promise<string>(() => undefined)
    });
    // rút ngắn timeout thực tế dưới mức tối thiểu của loadConfig bằng cấu hình trực tiếp
    h.deps.config = { ...makeConfig(), timeoutMs: 50 };
    const res = await handleExportHtmlRequest(post({ project: makeProject() }), h.deps);
    assert.equal(res.status, 504);
    assert.equal(errBody(res).error_code, 'EXPORT_TIMEOUT');
    resetExportRateLimiter();
  });

  await runTest('ExportAPI: Google chưa cấu hình -> 503 không lộ tên biến; response quá lớn -> 413 RESPONSE_TOO_LARGE', async () => {
    resetExportRateLimiter();
    const noStorage = makeHarness({ getStorage: () => ({ ok: false }) });
    const res = await handleExportHtmlRequest(post({ project: makeProject() }), noStorage.deps);
    assert.equal(res.status, 503);
    assert.ok(!/GOOGLE_|SERVICE_ACCOUNT|ENV/i.test(res.body), 'không lộ tên biến môi trường');

    const small = makeHarness({ config: makeConfig({ maxResponseBytes: 1000 }) });
    const big = await handleExportHtmlRequest(post({ project: makeProject(), options: { contentScope: '2d' } }), small.deps);
    assert.equal(big.status, 413);
    assert.equal(errBody(big).error_code, 'RESPONSE_TOO_LARGE');
    assert.equal(small.drive.filesByRole('exported_html').length, 1, 'file vẫn được lưu trên Drive');
    resetExportRateLimiter();
  });

  // ===================== Body raw (nguyên file JSON dự án) =====================
  await runTest('ExportAPI raw: gửi nguyên nội dung file JSON dự án -> HTML giống hệt nhập file vào web rồi xuất HTML', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    const project = makeProject(); // đúng như nội dung một file .json dự án
    const rawText = JSON.stringify(project);
    const res = await handleExportHtmlRequest(
      { method: 'POST', headers: { authorization: `Bearer ${API_KEY}`, 'content-type': 'application/json' }, rawBody: Buffer.from(rawText) },
      h.deps
    );
    assert.equal(res.status, 200, res.body.slice(0, 300));
    assert.match(res.body, /^<!doctype html/i);

    // Quy trình của web: JSON.parse -> migrateAndValidateProject -> ExportService.generateHtmlViewerString (mặc định both/light/all)
    const migrated = migrateAndValidateProject(JSON.parse(rawText));
    assert.ok(migrated.ok);
    if (migrated.ok) {
      const webHtml = await ExportService.generateHtmlViewerString(migrated.project, {
        contentScope: 'both',
        background3D: 'light',
        floorScope: 'all'
      });
      assert.equal(res.body, webHtml);
    }
    // JSON lưu trên Drive chính là file người dùng gửi (nhập lại vào web được)
    assert.equal(h.drive.filesByRole('source_json')[0].content, rawText);
    assert.equal([...h.sheets.rows.values()][0].status, 'COMPLETED');
  });

  await runTest('ExportAPI raw: tùy chọn qua query string (3d, dark, floorId) và metadata qua query', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    const project = makeProject();
    const floorId = (project.floors as Array<{ id: string }>)[1].id;
    const res = await handleExportHtmlRequest(
      {
        method: 'POST',
        headers: { authorization: `Bearer ${API_KEY}`, 'content-type': 'application/json' },
        rawBody: Buffer.from(JSON.stringify(project)),
        query: { contentScope: '3d', background3D: 'dark', floorScope: floorId, source: 'ODOO', ignored: 'x' }
      },
      h.deps
    );
    assert.equal(res.status, 200, res.body.slice(0, 300));
    assert.match(res.headers['Content-Disposition'], /_3D_Viewer\.html"/);
    const migrated = migrateAndValidateProject(project);
    assert.ok(migrated.ok);
    if (migrated.ok) {
      const webHtml = await ExportService.generateHtmlViewerString(migrated.project, {
        contentScope: '3d',
        background3D: 'dark',
        floorScope: floorId
      });
      assert.equal(res.body, webHtml);
    }
    const row = [...h.sheets.rows.values()][0];
    assert.equal(row.html_scope, '3d');
    assert.equal(row.background_3d, 'dark');
    assert.equal(row.floor_scope, floorId);
    assert.equal(row.source, 'ODOO');
  });

  await runTest('ExportAPI raw: lỗi đúng mã — option sai 400, không phải dự án 400, scope bị cấm 403, floor sai 404', async () => {
    resetExportRateLimiter();
    const project = makeProject();
    const send = async (query: Record<string, string>, body: unknown = project, key = API_KEY) => {
      const h = makeHarness();
      return handleExportHtmlRequest(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          rawBody: Buffer.from(JSON.stringify(body)),
          query
        },
        h.deps
      );
    };
    assert.equal((await send({ contentScope: '4d' })).status, 400);
    assert.equal((await send({ viewer3DRuntimeJs: 'x', floorScope: 'khong-co' })).status, 404, 'khóa lạ ở query bị bỏ qua, floor sai vẫn bị bắt');
    assert.equal((await send({}, { hello: 'world' })).status, 400);
    assert.equal((await send({}, [1, 2, 3])).status, 400);
    assert.equal((await send({}, project, OTHER_KEY)).status, 403, 'client chỉ được 2d nhưng mặc định là both');
    assert.equal((await send({ contentScope: '2d' }, project, OTHER_KEY)).status, 200);
    const { nodes: _nodes, ...noNodes } = project;
    assert.equal((await send({}, noNodes)).status, 422);
    resetExportRateLimiter();
  });

  await runTest('ExportAPI raw: cùng Idempotency-Key + cùng file nhưng khác tùy chọn query -> 409; cùng tùy chọn -> replay', async () => {
    resetExportRateLimiter();
    const h = makeHarness();
    const raw = Buffer.from(JSON.stringify(makeProject()));
    const mk = (query: Record<string, string>) => ({
      method: 'POST',
      headers: { authorization: `Bearer ${API_KEY}`, 'content-type': 'application/json', 'idempotency-key': 'RAW-KEY-1' },
      rawBody: raw,
      query
    });
    assert.equal((await handleExportHtmlRequest(mk({ contentScope: '2d' }), h.deps)).status, 200);
    const replay = await handleExportHtmlRequest(mk({ contentScope: '2d' }), h.deps);
    assert.equal(replay.status, 200);
    assert.equal(replay.headers['X-Idempotent-Replay'], 'true');
    const conflict = await handleExportHtmlRequest(mk({ contentScope: '3d' }), h.deps);
    assert.equal(conflict.status, 409);
    assert.equal(errBody(conflict).error_code, 'IDEMPOTENCY_CONFLICT');
    resetExportRateLimiter();
  });

  await runTest('ExportAPI parseExportRequest: nhận diện envelope và raw', () => {
    const client = makeConfig().clients[0];
    assert.equal(parseExportRequest({ project: { nodes: [] } }, client).mode, 'envelope');
    assert.equal(parseExportRequest({ nodes: [], assets: {} }, client, { floorScope: 'all' }).mode, 'raw');
    assert.equal(parseExportRequest({ assets: {} }, client).mode, 'raw');
    assert.throws(() => parseExportRequest({ options: {} }, client), (e: unknown) => (e as ExportApiError).status === 400);
    assert.throws(() => parseExportRequest(null, client), (e: unknown) => (e as ExportApiError).status === 400);
  });

  // ===================== Chế độ không dùng Google =====================
  await runTest('ExportAPI storage=none: chỉ trả HTML, không chạm Drive/Sheets, không cần Idempotency-Key', async () => {
    resetExportRateLimiter();
    let storageTouched = false;
    const h = makeHarness({
      config: makeConfig({ storageMode: 'none' }),
      getStorage: () => {
        storageTouched = true;
        return { ok: false };
      }
    });
    const project = makeProject();
    const raw = Buffer.from(JSON.stringify(project));
    const res = await handleExportHtmlRequest(
      { method: 'POST', headers: { authorization: `Bearer ${API_KEY}`, 'content-type': 'application/json' }, rawBody: raw },
      h.deps
    );
    assert.equal(res.status, 200, res.body.slice(0, 300));
    assert.equal(storageTouched, false, 'không khởi tạo Google storage');
    assert.equal(res.headers['X-Storage'], 'none');
    assert.equal(res.headers['X-Drive-HTML-File-ID'], undefined);
    assert.equal(res.headers['X-Export-Status'], 'completed');
    assert.match(res.headers['X-Request-ID'], REQUEST_ID_PATTERN);
    assert.match(res.headers['Content-Disposition'], /_Viewer\.html"/);
    const migrated = migrateAndValidateProject(project);
    assert.ok(migrated.ok);
    if (migrated.ok) {
      assert.equal(
        res.body,
        await ExportService.generateHtmlViewerString(migrated.project, { contentScope: 'both', background3D: 'light', floorScope: 'all' })
      );
    }
    assert.equal(h.drive.files.size, 0);
    assert.equal(h.sheets.rows.size, 0);

    // Dạng envelope cũng chạy được ở chế độ none
    const env = await handleExportHtmlRequest(post({ project, options: { contentScope: '2d' } }), h.deps);
    assert.equal(env.status, 200);
    // Lỗi dữ liệu vẫn đúng mã và không ghi Sheets
    const bad = await handleExportHtmlRequest(post({ project: { ...project, nodes: undefined } }), h.deps);
    assert.equal(bad.status, 422);
    const floor = await handleExportHtmlRequest(post({ project, options: { floorScope: 'khong-co' } }), h.deps);
    assert.equal(floor.status, 404);
    assert.equal(h.sheets.rows.size, 0);
    assert.equal(storageTouched, false);
    // Xác thực vẫn bắt buộc
    const unauth = await handleExportHtmlRequest(post({ project }, { authorization: 'Bearer nope-nope-nope-nope-nope' }), h.deps);
    assert.equal(unauth.status, 401);
    resetExportRateLimiter();
  });

  await runTest('ExportAPI storage=none: lỗi exporter -> 500 không lộ chi tiết; response quá lớn -> 413 không nhắc Drive', async () => {
    resetExportRateLimiter();
    const failing = makeHarness({
      config: makeConfig({ storageMode: 'none' }),
      generateHtml: async () => {
        throw new Error('internal /srv/secret.ts');
      }
    });
    const res = await handleExportHtmlRequest(post({ project: makeProject() }), failing.deps);
    assert.equal(res.status, 500);
    assert.ok(!res.body.includes('secret.ts'));
    const big = makeHarness({ config: makeConfig({ storageMode: 'none', maxResponseBytes: 1000 }) });
    const tooBig = await handleExportHtmlRequest(post({ project: makeProject(), options: { contentScope: '2d' } }), big.deps);
    assert.equal(tooBig.status, 413);
    assert.ok(!tooBig.body.includes('drive_html_file_id'));
    resetExportRateLimiter();
  });

  await runTest('ExportAPI config: EXPORT_API_STORAGE_MODE mặc định google, chỉ "none" mới tắt Google', () => {
    assert.equal(loadExportApiConfig({} as NodeJS.ProcessEnv).storageMode, 'google');
    assert.equal(loadExportApiConfig({ EXPORT_API_STORAGE_MODE: 'NONE' } as NodeJS.ProcessEnv).storageMode, 'none');
    assert.equal(loadExportApiConfig({ EXPORT_API_STORAGE_MODE: 'off' } as NodeJS.ProcessEnv).storageMode, 'google');
  });

  await runTest('ExportAPI config: chịu được các kiểu dán EXPORT_API_KEYS_JSON sai thường gặp + EXPORT_API_KEY đơn', async () => {
    const K = 'KhoaMoi-0123456789abcdef';
    const variants = [
      `{"LOCAL":"${K}"}`,
      `'{"LOCAL":"${K}"}'`,
      `"{"LOCAL":"${K}"}"`,
      `"{\\"LOCAL\\":\\"${K}\\"}"`,
      `{\u201CLOCAL\u201D:\u201C${K}\u201D}`,
      `{LOCAL:${K}}`,
      `{'LOCAL':'${K}'}`,
      `\uFEFF {"LOCAL":"${K}"}  `,
      `EXPORT_API_KEYS_JSON={"LOCAL":"${K}"}`
    ];
    for (const v of variants) {
      const clients = parseApiClients(v, 30);
      assert.equal(clients.length, 1, `phải nạp được: ${v}`);
      assert.equal(clients[0].clientId, 'LOCAL');
      assert.equal(clients[0].apiKeyHash, sha256Hex(K));
    }
    assert.equal(parseLooseJsonObject('không phải json'), null);
    assert.equal(parseApiClients('{"LOCAL":"ngan"}', 30).length, 0, 'khóa < 16 ký tự vẫn bị bỏ');
    assert.equal(parseApiClients('[1,2]', 30).length, 0);

    const single = loadExportApiConfig({ EXPORT_API_KEY: `"${K}"` } as NodeJS.ProcessEnv);
    assert.equal(single.clients.length, 1);
    assert.equal(single.clients[0].clientId, 'DEFAULT');
    assert.equal(authenticateClient(`Bearer ${K}`, single.clients).clientId, 'DEFAULT');
    assert.throws(() => authenticateClient('Bearer sai-khoa-sai-khoa-sai', single.clients));
    assert.equal(loadExportApiConfig({ EXPORT_API_KEY: 'ngan' } as NodeJS.ProcessEnv).clients.length, 0);
    const both = loadExportApiConfig({ EXPORT_API_KEYS_JSON: `{"A":"${K}"}`, EXPORT_API_KEY: 'khoa-khac-0123456789abc' } as NodeJS.ProcessEnv);
    assert.deepEqual(both.clients.map(c => c.clientId).sort(), ['A', 'DEFAULT']);
  });

  await runTest('ExportAPI: không có khóa nào -> 401 (không lộ lý do cho client) và ghi cảnh báo vào log máy chủ', async () => {
    resetExportRateLimiter();
    const h = makeHarness({ config: makeConfig({ clients: [] }) });
    const res = await handleExportHtmlRequest(post({ project: makeProject() }), h.deps);
    assert.equal(res.status, 401);
    assert.ok(!/EXPORT_API|JSON|cấu hình/i.test(res.body), 'không lộ lý do cấu hình cho client');
    assert.ok(h.logs.some(l => l.event === 'export_html_config_error'));
  });
}

runStandaloneSuite(import.meta.url, runExportHtmlApiTests);
