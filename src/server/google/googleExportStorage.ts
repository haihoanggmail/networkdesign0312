import { GoogleTokenProvider, parseServiceAccountCredentials } from './googleAuth';
import { GoogleDriveService } from './googleDriveService';
import { GoogleSheetsService } from './googleSheetsService';
import { loadGoogleStorageConfig } from './googleStorageConfig';
import type { ExportDriveStorage, ExportLogStorage } from '../export/exportHtmlTypes';

export interface GoogleExportStorage {
  drive: ExportDriveStorage;
  sheets: ExportLogStorage;
}

let cached: { key: string; storage: GoogleExportStorage } | null = null;

/**
 * Tạo (và cache theo process) cặp Drive/Sheets từ biến môi trường.
 * Trả `null` + danh sách biến thiếu nếu chưa cấu hình — KHÔNG ném lỗi chứa giá trị bí mật.
 */
export function getGoogleExportStorage(
  env: NodeJS.ProcessEnv = process.env
): { ok: true; storage: GoogleExportStorage } | { ok: false; missing: string[] } {
  const cfg = loadGoogleStorageConfig(env);
  if (!cfg.ok) return { ok: false, missing: cfg.missing };

  const cacheKey = [
    cfg.config.serviceAccountBase64.length,
    cfg.config.spreadsheetId,
    cfg.config.worksheetName,
    cfg.config.rootFolderId,
    cfg.config.jsonFolderId,
    cfg.config.htmlFolderId,
    cfg.config.systemFolderId,
    cfg.config.impersonateUser
  ].join('|');
  if (cached && cached.key === cacheKey) return { ok: true, storage: cached.storage };

  let creds;
  try {
    creds = parseServiceAccountCredentials(cfg.config.serviceAccountBase64);
  } catch (err) {
    return { ok: false, missing: [err instanceof Error ? err.message : 'GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 không hợp lệ'] };
  }
  const tokens = new GoogleTokenProvider(creds, cfg.config.impersonateUser);
  const storage: GoogleExportStorage = {
    drive: new GoogleDriveService(cfg.config, tokens),
    sheets: new GoogleSheetsService(cfg.config, tokens)
  };
  cached = { key: cacheKey, storage };
  return { ok: true, storage };
}
