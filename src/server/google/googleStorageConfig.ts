const FOLDER_ID_PATTERN = /^[A-Za-z0-9_-]{10,100}$/;
const SPREADSHEET_ID_PATTERN = /^[A-Za-z0-9_-]{20,100}$/;
const WORKSHEET_NAME_PATTERN = /^[A-Za-z0-9_ .-]{1,60}$/;

export interface GoogleStorageConfig {
  serviceAccountBase64: string;
  rootFolderId?: string;
  jsonFolderId?: string;
  htmlFolderId?: string;
  systemFolderId?: string;
  spreadsheetId: string;
  worksheetName: string;
  /** Domain-wide delegation: đóng vai người dùng Workspace (tùy chọn). */
  impersonateUser?: string;
  drivePrivate: boolean;
}

export type GoogleStorageConfigResult =
  | { ok: true; config: GoogleStorageConfig }
  | { ok: false; missing: string[] };

function clean(v: string | undefined): string | undefined {
  const t = (v || '').trim();
  return t || undefined;
}

export function loadGoogleStorageConfig(env: NodeJS.ProcessEnv = process.env): GoogleStorageConfigResult {
  const missing: string[] = [];
  const serviceAccountBase64 = clean(env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64);
  const rootFolderId = clean(env.GOOGLE_DRIVE_ROOT_FOLDER_ID);
  const jsonFolderId = clean(env.GOOGLE_DRIVE_JSON_FOLDER_ID);
  const htmlFolderId = clean(env.GOOGLE_DRIVE_HTML_FOLDER_ID);
  const systemFolderId = clean(env.GOOGLE_DRIVE_SYSTEM_FOLDER_ID);
  const spreadsheetId = clean(env.GOOGLE_SHEETS_SPREADSHEET_ID);
  const worksheetName = clean(env.GOOGLE_SHEETS_WORKSHEET_NAME) || 'API_LOG';
  const impersonateUser = clean(env.GOOGLE_IMPERSONATE_USER);

  if (!serviceAccountBase64) missing.push('GOOGLE_SERVICE_ACCOUNT_JSON_BASE64');
  if (!spreadsheetId) missing.push('GOOGLE_SHEETS_SPREADSHEET_ID');
  // Cần thư mục gốc, hoặc đủ ba thư mục con JSON/HTML/SYSTEM.
  if (!rootFolderId && !(jsonFolderId && htmlFolderId && systemFolderId)) {
    missing.push('GOOGLE_DRIVE_ROOT_FOLDER_ID (hoặc đủ GOOGLE_DRIVE_JSON_FOLDER_ID + _HTML_ + _SYSTEM_)');
  }

  for (const [name, value] of [
    ['GOOGLE_DRIVE_ROOT_FOLDER_ID', rootFolderId],
    ['GOOGLE_DRIVE_JSON_FOLDER_ID', jsonFolderId],
    ['GOOGLE_DRIVE_HTML_FOLDER_ID', htmlFolderId],
    ['GOOGLE_DRIVE_SYSTEM_FOLDER_ID', systemFolderId]
  ] as const) {
    if (value && !FOLDER_ID_PATTERN.test(value)) missing.push(`${name} (định dạng không hợp lệ)`);
  }
  if (spreadsheetId && !SPREADSHEET_ID_PATTERN.test(spreadsheetId)) {
    missing.push('GOOGLE_SHEETS_SPREADSHEET_ID (định dạng không hợp lệ)');
  }
  if (!WORKSHEET_NAME_PATTERN.test(worksheetName)) {
    missing.push('GOOGLE_SHEETS_WORKSHEET_NAME (định dạng không hợp lệ)');
  }
  if (impersonateUser && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(impersonateUser)) {
    missing.push('GOOGLE_IMPERSONATE_USER (không phải email hợp lệ)');
  }
  // Đặc tả yêu cầu file luôn private: không có chế độ công khai.
  if ((env.GOOGLE_DRIVE_PRIVATE || 'true').trim().toLowerCase() === 'false') {
    missing.push('GOOGLE_DRIVE_PRIVATE=false không được hỗ trợ (file luôn private)');
  }

  if (missing.length > 0 || !serviceAccountBase64 || !spreadsheetId) return { ok: false, missing };
  return {
    ok: true,
    config: {
      serviceAccountBase64,
      rootFolderId,
      jsonFolderId,
      htmlFolderId,
      systemFolderId,
      spreadsheetId,
      worksheetName,
      impersonateUser,
      drivePrivate: true
    }
  };
}
