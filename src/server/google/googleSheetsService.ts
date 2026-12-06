import { sanitizeSpreadsheetCell } from '../trackService';
import { GoogleApiError, googleErrorFromResponse, withRetry } from './googleErrorHandler';
import type { RetryOptions } from './googleErrorHandler';
import type { GoogleTokenProvider } from './googleAuth';
import type { GoogleStorageConfig } from './googleStorageConfig';
import type { ApiLogRecord, ExportLogStorage } from '../export/exportHtmlTypes';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const REQUEST_TIMEOUT_MS = 30_000;

/** Thứ tự cột A..Y (mục 7.2). Không đổi thứ tự khi đã có dữ liệu. */
export const API_LOG_COLUMNS: ReadonlyArray<keyof ApiLogRecord> = [
  'timestamp',
  'request_id',
  'idempotency_key',
  'client_id',
  'project_id',
  'project_name',
  'requested_by',
  'source',
  'json_filename',
  'json_drive_file_id',
  'html_filename',
  'html_drive_file_id',
  'html_scope',
  'background_3d',
  'floor_scope',
  'payload_size_bytes',
  'html_size_bytes',
  'duration_ms',
  'status',
  'error_code',
  'error_message',
  'exporter_version',
  'api_version',
  'retry_count',
  'log_sync_status'
];

const LAST_COLUMN = 'Y';
const NUMERIC_COLUMNS = new Set<keyof ApiLogRecord>([
  'payload_size_bytes',
  'html_size_bytes',
  'duration_ms',
  'retry_count'
]);

export function recordToRow(record: ApiLogRecord): Array<string | number> {
  return API_LOG_COLUMNS.map(col => {
    const v = record[col];
    if (NUMERIC_COLUMNS.has(col)) return typeof v === 'number' && Number.isFinite(v) ? v : '';
    // Chặn công thức (=,+,-,@) và ký tự điều khiển; error_message được giới hạn độ dài.
    return sanitizeSpreadsheetCell(v, col === 'error_message' ? 300 : 256);
  });
}

export function rowToRecord(row: unknown[]): ApiLogRecord {
  const rec: Record<string, string | number> = {};
  API_LOG_COLUMNS.forEach((col, i) => {
    const cell = row[i];
    if (NUMERIC_COLUMNS.has(col)) rec[col] = cell === undefined || cell === '' ? '' : Number(cell);
    else rec[col] = cell === undefined || cell === null ? '' : String(cell);
  });
  return rec as unknown as ApiLogRecord;
}

export interface SheetsServiceDeps {
  fetchFn?: typeof fetch;
  retry?: RetryOptions;
}

export class GoogleSheetsService implements ExportLogStorage {
  private readonly fetchFn: typeof fetch;
  private readonly retry: RetryOptions;
  private ready: Promise<void> | null = null;

  constructor(
    private readonly config: GoogleStorageConfig,
    private readonly tokens: Pick<GoogleTokenProvider, 'getAccessToken'>,
    deps: SheetsServiceDeps = {}
  ) {
    this.fetchFn = deps.fetchFn ?? fetch;
    this.retry = deps.retry ?? {};
  }

  private get sheetRef(): string {
    // Tên worksheet được xác thực bằng regex ở googleStorageConfig nên an toàn khi nhúng vào A1 notation.
    return `'${this.config.worksheetName}'`;
  }

  private async call(operation: string, url: string, init: RequestInit = {}): Promise<Response> {
    return withRetry(async () => {
      const token = await this.tokens.getAccessToken();
      let res: Response;
      try {
        res = await this.fetchFn(url, {
          ...init,
          headers: {
            ...(init.headers as Record<string, string>),
            Authorization: `Bearer ${token}`,
            ...(init.body ? { 'Content-Type': 'application/json; charset=UTF-8' } : {})
          },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
      } catch (err) {
        throw new GoogleApiError(operation, undefined, 'network', err);
      }
      if (!res.ok) throw await googleErrorFromResponse(operation, res);
      return res;
    }, this.retry);
  }

  private valuesUrl(range: string, query = ''): string {
    return `${SHEETS_API}/${this.config.spreadsheetId}/values/${encodeURIComponent(range)}${query}`;
  }

  /** Bảo đảm worksheet tồn tại và có hàng tiêu đề (chạy một lần mỗi process). */
  private ensureReady(): Promise<void> {
    if (!this.ready) {
      this.ready = this.doEnsureReady().catch(err => {
        this.ready = null;
        throw err;
      });
    }
    return this.ready;
  }

  private async doEnsureReady(): Promise<void> {
    const meta = await this.call(
      'kiểm tra spreadsheet',
      `${SHEETS_API}/${this.config.spreadsheetId}?fields=sheets.properties.title`
    );
    const data = (await meta.json()) as { sheets?: Array<{ properties?: { title?: string } }> };
    const exists = (data.sheets || []).some(s => s.properties?.title === this.config.worksheetName);
    if (!exists) {
      await this.call('tạo worksheet', `${SHEETS_API}/${this.config.spreadsheetId}:batchUpdate`, {
        method: 'POST',
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title: this.config.worksheetName } } }] })
      });
    }
    const header = await this.call('đọc tiêu đề', this.valuesUrl(`${this.sheetRef}!A1:${LAST_COLUMN}1`));
    const headerData = (await header.json()) as { values?: string[][] };
    if (!headerData.values?.[0]?.length) {
      await this.call(
        'ghi tiêu đề',
        this.valuesUrl(`${this.sheetRef}!A1:${LAST_COLUMN}1`, '?valueInputOption=RAW'),
        { method: 'PUT', body: JSON.stringify({ values: [[...API_LOG_COLUMNS]] }) }
      );
    }
  }

  /** Số dòng (1-based) của request_id, hoặc null. Chỉ đọc cột B, không đọc cả bảng. */
  private async findRowNumber(requestId: string): Promise<number | null> {
    const res = await this.call('tra cứu request_id', this.valuesUrl(`${this.sheetRef}!B2:B`));
    const data = (await res.json()) as { values?: string[][] };
    const rows = data.values || [];
    for (let i = rows.length - 1; i >= 0; i -= 1) {
      if (rows[i]?.[0] === requestId) return i + 2;
    }
    return null;
  }

  async findByRequestId(requestId: string): Promise<ApiLogRecord | null> {
    await this.ensureReady();
    const row = await this.findRowNumber(requestId);
    if (!row) return null;
    const res = await this.call('đọc dòng log', this.valuesUrl(`${this.sheetRef}!A${row}:${LAST_COLUMN}${row}`));
    const data = (await res.json()) as { values?: unknown[][] };
    return data.values?.[0] ? rowToRecord(data.values[0]) : null;
  }

  /** Upsert theo request_id: retry không bao giờ tạo bản ghi logic thứ hai. */
  async appendLog(record: ApiLogRecord): Promise<void> {
    await this.ensureReady();
    const row = await this.findRowNumber(record.request_id);
    const values = [recordToRow(record)];
    if (row) {
      await this.call(
        'cập nhật log',
        this.valuesUrl(`${this.sheetRef}!A${row}:${LAST_COLUMN}${row}`, '?valueInputOption=RAW'),
        { method: 'PUT', body: JSON.stringify({ values }) }
      );
      return;
    }
    await this.call(
      'ghi log',
      this.valuesUrl(`${this.sheetRef}!A:${LAST_COLUMN}`, ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS'),
      { method: 'POST', body: JSON.stringify({ values }) }
    );
  }

  async updateLogStatus(requestId: string, patch: Partial<ApiLogRecord>): Promise<void> {
    const current = await this.findByRequestId(requestId);
    if (!current) {
      throw new GoogleApiError('cập nhật trạng thái log', 404, 'log_not_found');
    }
    await this.appendLog({ ...current, ...patch, request_id: requestId });
  }
}
