import { ExportApiError } from '../export/exportHtmlTypes';

export class GoogleApiError extends Error {
  readonly status?: number;
  readonly operation: string;
  readonly transient: boolean;

  constructor(operation: string, status: number | undefined, detail?: string, cause?: unknown) {
    // Chỉ giữ tên thao tác + mã trạng thái + lý do ngắn; không bao giờ ghi token/credentials.
    super(`Google API lỗi khi ${operation}${status ? ` (HTTP ${status})` : ''}${detail ? `: ${detail}` : ''}`);
    this.name = 'GoogleApiError';
    this.status = status;
    this.operation = operation;
    this.transient = status === undefined || status === 408 || status === 429 || status >= 500;
    if (cause !== undefined) (this as { cause?: unknown }).cause = cause;
  }
}

const SAFE_REASON = /^[A-Za-z0-9_ .:-]{1,80}$/;

/** Rút gọn thông báo lỗi của Google thành "reason" an toàn để ghi log. */
export async function googleErrorFromResponse(operation: string, res: Response): Promise<GoogleApiError> {
  let reason: string | undefined;
  try {
    const parsed = (await res.json()) as {
      error?: { status?: string; errors?: Array<{ reason?: string }>; message?: string };
    };
    const candidate = parsed?.error?.errors?.[0]?.reason || parsed?.error?.status;
    if (candidate && SAFE_REASON.test(candidate)) reason = candidate;
  } catch {
    // body không phải JSON
  }
  return new GoogleApiError(operation, res.status, reason);
}

export function defaultSleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export interface RetryOptions {
  attempts?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

/** Retry với exponential backoff cho lỗi tạm thời (429/5xx/mạng). Lỗi 4xx khác ném ngay. */
export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const attempts = opts.attempts ?? 3;
  const base = opts.baseDelayMs ?? 300;
  const sleep = opts.sleep ?? defaultSleep;
  let lastErr: unknown;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const transient = err instanceof GoogleApiError ? err.transient : true;
      if (!transient || i === attempts - 1) break;
      await sleep(base * 2 ** i + Math.floor(Math.random() * 100));
    }
  }
  throw lastErr;
}

/** Chuyển lỗi lưu trữ thành lỗi API công khai: 5xx/mạng -> 503, 4xx (quyền/hạn mức/cấu hình) -> 502. */
export function mapGoogleError(err: unknown): ExportApiError {
  if (err instanceof ExportApiError) return err;
  if (err instanceof GoogleApiError && !err.transient) {
    return new ExportApiError(502, 'GOOGLE_API_ERROR', 'Google API từ chối yêu cầu lưu trữ.', [
      `operation: ${err.operation}`,
      ...(err.status ? [`status: ${err.status}`] : [])
    ]);
  }
  return new ExportApiError(503, 'STORAGE_UNAVAILABLE', 'Không thể lưu vào Google Drive hoặc Google Sheets lúc này.', [
    'Có thể thử lại với cùng Idempotency-Key.'
  ]);
}
