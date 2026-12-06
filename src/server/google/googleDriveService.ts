import crypto from 'node:crypto';
import { GoogleApiError, googleErrorFromResponse, withRetry } from './googleErrorHandler';
import type { RetryOptions } from './googleErrorHandler';
import type { GoogleTokenProvider } from './googleAuth';
import type { GoogleStorageConfig } from './googleStorageConfig';
import type {
  DriveFileResult,
  ExportDriveStorage,
  ExportManifest,
  StoredManifest,
  UploadFileInput
} from '../export/exportHtmlTypes';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const FILE_FIELDS = 'id,name,mimeType,createdTime,appProperties';
/** multipart tối đa 5MB theo Google; dùng ngưỡng thấp hơn rồi chuyển sang resumable. */
const MULTIPART_MAX_BYTES = 4 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 60_000;

export function driveQuote(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

/** appProperties của Drive: tổng key+value tối đa 124 byte -> cắt giá trị cho an toàn. */
export function appProp(key: string, value: string): string {
  const max = 124 - Buffer.byteLength(key, 'utf8') - 4;
  let out = value;
  while (Buffer.byteLength(out, 'utf8') > max) out = out.slice(0, -1);
  return out;
}

export interface DriveServiceDeps {
  fetchFn?: typeof fetch;
  now?: () => Date;
  retry?: RetryOptions;
}

export class GoogleDriveService implements ExportDriveStorage {
  private readonly fetchFn: typeof fetch;
  private readonly now: () => Date;
  private readonly retry: RetryOptions;
  private readonly folderCache = new Map<string, string>();

  constructor(
    private readonly config: GoogleStorageConfig,
    private readonly tokens: Pick<GoogleTokenProvider, 'getAccessToken'>,
    deps: DriveServiceDeps = {}
  ) {
    this.fetchFn = deps.fetchFn ?? fetch;
    this.now = deps.now ?? (() => new Date());
    this.retry = deps.retry ?? {};
  }

  // ---------- HTTP ----------

  private async call(operation: string, url: string, init: RequestInit = {}): Promise<Response> {
    return withRetry(async () => {
      const token = await this.tokens.getAccessToken();
      let res: Response;
      try {
        res = await this.fetchFn(url, {
          ...init,
          headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
      } catch (err) {
        throw new GoogleApiError(operation, undefined, 'network', err);
      }
      if (!res.ok) throw await googleErrorFromResponse(operation, res);
      return res;
    }, this.retry);
  }

  private async listFiles(operation: string, q: string, orderBy = 'createdTime', pageSize = 100): Promise<DriveFileResult[]> {
    const params = new URLSearchParams({
      q,
      fields: `files(${FILE_FIELDS})`,
      pageSize: String(pageSize),
      orderBy,
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true'
    });
    const res = await this.call(operation, `${DRIVE_API}/files?${params.toString()}`);
    const data = (await res.json()) as { files?: DriveFileResult[] };
    return data.files || [];
  }

  // ---------- Thư mục ----------

  private async findOrCreateFolder(name: string, parentId: string): Promise<string> {
    const cacheKey = `${parentId}/${name}`;
    const cached = this.folderCache.get(cacheKey);
    if (cached) return cached;

    const found = await this.listFiles(
      'tìm thư mục',
      `name = ${driveQuote(name)} and ${driveQuote(parentId)} in parents and mimeType = '${FOLDER_MIME}' and trashed = false`,
      'createdTime',
      1
    );
    if (found[0]) {
      this.folderCache.set(cacheKey, found[0].id);
      return found[0].id;
    }
    const res = await this.call(
      'tạo thư mục',
      `${DRIVE_API}/files?supportsAllDrives=true&fields=id`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId] })
      }
    );
    const created = (await res.json()) as { id: string };
    this.folderCache.set(cacheKey, created.id);
    return created.id;
  }

  private async baseFolder(kind: 'json' | 'html' | 'system'): Promise<string> {
    const explicit =
      kind === 'json' ? this.config.jsonFolderId : kind === 'html' ? this.config.htmlFolderId : this.config.systemFolderId;
    if (explicit) return explicit;
    const root = this.config.rootFolderId;
    if (!root) throw new GoogleApiError('xác định thư mục lưu trữ', 400, 'folder_not_configured');
    const name = kind === 'json' ? 'JSON_ARCHIVE' : kind === 'html' ? 'HTML_EXPORTS' : 'SYSTEM';
    return this.findOrCreateFolder(name, root);
  }

  /** <base>/<YYYY>/<MM> theo UTC (mục 6.1). */
  private async datedFolder(kind: 'json' | 'html'): Promise<string> {
    const base = await this.baseFolder(kind);
    const d = this.now();
    const year = await this.findOrCreateFolder(String(d.getUTCFullYear()), base);
    return this.findOrCreateFolder(String(d.getUTCMonth() + 1).padStart(2, '0'), year);
  }

  private async manifestFolder(): Promise<string> {
    const system = await this.baseFolder('system');
    return this.findOrCreateFolder('manifests', system);
  }

  // ---------- Upload ----------

  private buildMultipart(metadata: object, mimeType: string, content: string): { body: Buffer; boundary: string } {
    const boundary = `hachihi_${crypto.randomBytes(12).toString('hex')}`;
    const head = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
      'utf8'
    );
    const tail = Buffer.from(`\r\n--${boundary}--`, 'utf8');
    return { body: Buffer.concat([head, Buffer.from(content, 'utf8'), tail]), boundary };
  }

  private async createFile(
    operation: string,
    metadata: Record<string, unknown>,
    mimeType: string,
    content: string
  ): Promise<DriveFileResult> {
    const size = Buffer.byteLength(content, 'utf8');
    if (size <= MULTIPART_MAX_BYTES) {
      const { body, boundary } = this.buildMultipart(metadata, mimeType, content);
      const res = await this.call(
        operation,
        `${DRIVE_UPLOAD}/files?uploadType=multipart&supportsAllDrives=true&fields=${FILE_FIELDS}`,
        { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: new Uint8Array(body) }
      );
      return (await res.json()) as DriveFileResult;
    }
    // Resumable: khởi tạo phiên rồi PUT toàn bộ nội dung.
    const init = await this.call(
      operation,
      `${DRIVE_UPLOAD}/files?uploadType=resumable&supportsAllDrives=true&fields=${FILE_FIELDS}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': mimeType,
          'X-Upload-Content-Length': String(size)
        },
        body: JSON.stringify(metadata)
      }
    );
    const location = init.headers.get('location');
    if (!location || !location.startsWith('https://www.googleapis.com/')) {
      throw new GoogleApiError(operation, init.status, 'missing_upload_session');
    }
    const put = await this.call(operation, location, {
      method: 'PUT',
      headers: { 'Content-Type': mimeType },
      body: new Uint8Array(Buffer.from(content, 'utf8'))
    });
    return (await put.json()) as DriveFileResult;
  }

  private fileProps(input: UploadFileInput, role: 'source_json' | 'exported_html'): Record<string, string> {
    const props: Record<string, string> = {
      requestId: appProp('requestId', input.requestId),
      fileRole: role,
      apiVersion: appProp('apiVersion', input.apiVersion),
      exporterVersion: appProp('exporterVersion', input.exporterVersion)
    };
    if (input.projectId) props.projectId = appProp('projectId', input.projectId);
    return props;
  }

  async uploadJson(input: UploadFileInput): Promise<DriveFileResult> {
    const parent = await this.datedFolder('json');
    return this.createFile(
      'upload JSON',
      { name: input.filename, mimeType: 'application/json', parents: [parent], appProperties: this.fileProps(input, 'source_json') },
      'application/json; charset=UTF-8',
      input.content
    );
  }

  async uploadHtml(input: UploadFileInput): Promise<DriveFileResult> {
    const parent = await this.datedFolder('html');
    return this.createFile(
      'upload HTML',
      { name: input.filename, mimeType: 'text/html', parents: [parent], appProperties: this.fileProps(input, 'exported_html') },
      'text/html; charset=UTF-8',
      input.content
    );
  }

  // ---------- Tra cứu ----------

  /** Tìm file JSON/HTML đã upload cho một request (dùng khi retry để không tạo file trùng). */
  async findByRequestId(requestId: string): Promise<DriveFileResult[]> {
    const files = await this.listFiles(
      'tìm file theo requestId',
      `appProperties has { key='requestId' and value=${driveQuote(requestId)} } and trashed = false`
    );
    return files.filter(f => f.appProperties?.fileRole !== 'manifest');
  }

  async downloadFile(fileId: string): Promise<string> {
    if (!/^[A-Za-z0-9_-]{10,100}$/.test(fileId)) {
      throw new GoogleApiError('tải file', 400, 'invalid_file_id');
    }
    const res = await this.call('tải file', `${DRIVE_API}/files/${fileId}?alt=media&supportsAllDrives=true`);
    return res.text();
  }

  // ---------- Manifest ----------

  private manifestProps(m: ExportManifest): Record<string, string> {
    const props: Record<string, string> = {
      requestId: appProp('requestId', m.requestId),
      fileRole: 'manifest',
      status: m.status
    };
    if (m.idempotencyScope) props.idemScope = appProp('idemScope', m.idempotencyScope);
    return props;
  }

  async createManifest(manifest: ExportManifest): Promise<StoredManifest> {
    const parent = await this.manifestFolder();
    const file = await this.createFile(
      'tạo manifest',
      {
        name: `${manifest.requestId}_manifest.json`,
        mimeType: 'application/json',
        parents: [parent],
        appProperties: this.manifestProps(manifest)
      },
      'application/json; charset=UTF-8',
      JSON.stringify(manifest)
    );
    return { fileId: file.id, createdTime: file.createdTime, manifest };
  }

  async updateManifest(fileId: string, manifest: ExportManifest): Promise<void> {
    const { body, boundary } = this.buildMultipart(
      { appProperties: this.manifestProps(manifest) },
      'application/json; charset=UTF-8',
      JSON.stringify(manifest)
    );
    await this.call(
      'cập nhật manifest',
      `${DRIVE_UPLOAD}/files/${fileId}?uploadType=multipart&supportsAllDrives=true&fields=id`,
      { method: 'PATCH', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: new Uint8Array(body) }
    );
  }

  private async toStored(file: DriveFileResult): Promise<StoredManifest | null> {
    try {
      const text = await this.downloadFile(file.id);
      return { fileId: file.id, createdTime: file.createdTime, manifest: JSON.parse(text) as ExportManifest };
    } catch (err) {
      if (err instanceof SyntaxError) return null;
      throw err;
    }
  }

  async getManifest(requestId: string): Promise<StoredManifest | null> {
    const files = await this.listFiles(
      'tìm manifest',
      `appProperties has { key='requestId' and value=${driveQuote(requestId)} } and appProperties has { key='fileRole' and value='manifest' } and trashed = false`,
      'createdTime',
      1
    );
    return files[0] ? this.toStored(files[0]) : null;
  }

  /** Trả danh sách manifest cùng phạm vi idempotency, cũ nhất trước (dùng để chọn "người thắng"). */
  async findManifestsByIdempotencyScope(scope: string): Promise<StoredManifest[]> {
    const files = await this.listFiles(
      'tìm manifest theo idempotency',
      `appProperties has { key='idemScope' and value=${driveQuote(appProp('idemScope', scope))} } and appProperties has { key='fileRole' and value='manifest' } and trashed = false`,
      'createdTime'
    );
    const out: StoredManifest[] = [];
    for (const f of files) {
      const stored = await this.toStored(f);
      if (stored) out.push(stored);
    }
    return out;
  }

  /** Chỉ dùng để dọn manifest TRÙNG do chính request này vừa tạo (cleanup có kiểm soát). */
  async deleteManifest(fileId: string): Promise<void> {
    await this.call('xóa manifest trùng', `${DRIVE_API}/files/${fileId}?supportsAllDrives=true`, { method: 'DELETE' });
  }
}
