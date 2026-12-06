import type { ExportContentScope } from '../../services/export/exportTypes';

/** Mã lỗi công khai của API xuất HTML (khớp bảng 4.6 trong đặc tả + các mã bổ sung ở cuối). */
export type ExportErrorCode =
  | 'INVALID_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'FLOOR_NOT_FOUND'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'INVALID_PROJECT'
  | 'RATE_LIMITED'
  | 'EXPORT_FAILED'
  | 'GOOGLE_API_ERROR'
  | 'STORAGE_UNAVAILABLE'
  | 'EXPORT_TIMEOUT'
  // Bổ sung theo mục 10 của đặc tả
  | 'IDEMPOTENCY_CONFLICT'
  | 'REQUEST_IN_PROGRESS'
  // Bổ sung vận hành
  | 'API_DISABLED'
  | 'RESPONSE_TOO_LARGE'
  | 'METHOD_NOT_ALLOWED';

export class ExportApiError extends Error {
  readonly status: number;
  readonly code: ExportErrorCode;
  readonly details: string[];
  readonly retryAfterSec?: number;
  /** true khi service đã tự ghi dòng nhật ký cho lỗi này (controller không ghi lần nữa). */
  logged = false;

  constructor(
    status: number,
    code: ExportErrorCode,
    message: string,
    details: string[] = [],
    retryAfterSec?: number
  ) {
    super(message);
    this.name = 'ExportApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSec = retryAfterSec;
  }
}

export interface ExportHtmlOptions {
  contentScope: ExportContentScope;
  background3D: 'light' | 'dark';
  /** 'all' | 'active' | floorId hợp lệ */
  floorScope: string;
}

export const DEFAULT_EXPORT_OPTIONS: ExportHtmlOptions = {
  contentScope: 'both',
  background3D: 'light',
  floorScope: 'all'
};

/** Chỉ các trường này của `metadata` được phép đi vào nhật ký (mục 13.2). */
export interface ExportMetadata {
  source?: string;
  requestedBy?: string;
  externalReference?: string;
}

export interface ExportApiClient {
  clientId: string;
  /** SHA-256 (hex) của API Key. Không bao giờ giữ khóa gốc trong bộ nhớ sau khi nạp cấu hình. */
  apiKeyHash: string;
  enabled: boolean;
  /** Số request/phút cho riêng client này. */
  rateLimit: number;
  allowedScopes: ExportContentScope[];
}

/** `google`: lưu JSON + HTML lên Drive, ghi Sheets (mặc định). `none`: chỉ xuất và trả HTML, không dùng Google. */
export type ExportStorageMode = 'google' | 'none';

export interface ExportApiConfig {
  enabled: boolean;
  storageMode: ExportStorageMode;
  clients: ExportApiClient[];
  maxBodyBytes: number;
  maxHtmlBytes: number;
  defaultRateLimit: number;
  maxConcurrent: number;
  timeoutMs: number;
  apiVersion: string;
  exporterVersion: string;
  /** Giới hạn dung lượng response (Vercel ~4.5MB). undefined = không giới hạn. */
  maxResponseBytes?: number;
}

export type ManifestStatus =
  | 'IN_PROGRESS'
  | 'PARTIAL_STORAGE'
  | 'PENDING_LOG'
  | 'COMPLETED'
  | 'FAILED';

/** Manifest lưu trong SYSTEM/manifests (mục 10.5). */
export interface ExportManifest {
  requestId: string;
  clientId: string;
  /** sha256(clientId + ':' + idempotencyKey). Không lưu khóa gốc của client. */
  idempotencyScope?: string;
  payloadHash: string;
  status: ManifestStatus;
  jsonFileId?: string;
  jsonFilename?: string;
  htmlFileId?: string;
  htmlFilename?: string;
  sheetsLogged: boolean;
  retryCount: number;
  projectId?: string;
  projectName?: string;
  options: ExportHtmlOptions;
  metadata?: ExportMetadata;
  payloadSizeBytes: number;
  htmlSizeBytes?: number;
  errorCode?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface DriveFileResult {
  id: string;
  name: string;
  mimeType?: string;
  createdTime?: string;
  appProperties?: Record<string, string>;
}

export interface UploadFileInput {
  requestId: string;
  filename: string;
  content: string;
  projectId?: string;
  apiVersion: string;
  exporterVersion: string;
}

export interface StoredManifest {
  fileId: string;
  createdTime?: string;
  manifest: ExportManifest;
}

/** Hợp đồng lưu trữ Drive mà ExportHtmlService phụ thuộc (dễ thay bằng bản giả khi test). */
export interface ExportDriveStorage {
  uploadJson(input: UploadFileInput): Promise<DriveFileResult>;
  uploadHtml(input: UploadFileInput): Promise<DriveFileResult>;
  findByRequestId(requestId: string): Promise<DriveFileResult[]>;
  downloadFile(fileId: string): Promise<string>;
  createManifest(manifest: ExportManifest): Promise<StoredManifest>;
  updateManifest(fileId: string, manifest: ExportManifest): Promise<void>;
  getManifest(requestId: string): Promise<StoredManifest | null>;
  findManifestsByIdempotencyScope(scope: string): Promise<StoredManifest[]>;
  deleteManifest(fileId: string): Promise<void>;
}

/** 25 cột A..Y của sheet API_LOG (mục 7.2). */
export interface ApiLogRecord {
  timestamp: string;
  request_id: string;
  idempotency_key: string;
  client_id: string;
  project_id: string;
  project_name: string;
  requested_by: string;
  source: string;
  json_filename: string;
  json_drive_file_id: string;
  html_filename: string;
  html_drive_file_id: string;
  html_scope: string;
  background_3d: string;
  floor_scope: string;
  payload_size_bytes: number | '';
  html_size_bytes: number | '';
  duration_ms: number | '';
  status: string;
  error_code: string;
  error_message: string;
  exporter_version: string;
  api_version: string;
  retry_count: number;
  log_sync_status: string;
}

export interface ExportLogStorage {
  /** Upsert theo request_id: không bao giờ tạo hai dòng cho cùng một request. */
  appendLog(record: ApiLogRecord): Promise<void>;
  findByRequestId(requestId: string): Promise<ApiLogRecord | null>;
  updateLogStatus(requestId: string, patch: Partial<ApiLogRecord>): Promise<void>;
}

export interface ExportHtmlRequestInput {
  requestId: string;
  client: ExportApiClient;
  idempotencyKey?: string;
  /** Envelope gốc đã parse (chưa migrate) — dùng để lưu JSON gốc. */
  originalRequest: unknown;
  /** Văn bản JSON thô nếu có (Express); nếu không có sẽ pretty-print từ originalRequest. */
  rawJsonText?: string;
  project: unknown;
  options: ExportHtmlOptions;
  metadata: ExportMetadata;
  payloadHash: string;
  payloadSizeBytes: number;
  startedAtMs: number;
}

export interface ExportHtmlSuccess {
  requestId: string;
  html: string;
  filename: string;
  /** Chỉ có khi storageMode = google. */
  htmlDriveFileId?: string;
  jsonDriveFileId?: string;
  durationMs: number;
  replayed: boolean;
  warningsCount: number;
  timings: { exportMs: number; driveMs: number; sheetsMs: number };
}
