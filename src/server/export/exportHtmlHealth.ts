import { loadExportApiConfig } from './exportHtmlConfig';
import { loadGoogleStorageConfig } from '../google/googleStorageConfig';

export interface ExportHealthPayload {
  success: boolean;
  service: 'network-export-api';
  enabled: boolean;
  exporter: 'available' | 'unavailable';
  storageMode: 'google' | 'none';
  /** Số API Key nạp được từ EXPORT_API_KEYS_JSON (chỉ là con số, không lộ tên/khóa). 0 = JSON sai hoặc khóa < 16 ký tự. */
  apiKeysLoaded: number;
  googleDrive: 'configured' | 'not_configured' | 'disabled';
  googleSheets: 'configured' | 'not_configured' | 'disabled';
  version: string;
}

/**
 * Readiness mức cấu hình: KHÔNG gọi Google API ở mỗi lần health check (mục 15.3).
 * Chỉ kiểm tra runtime 3D đọc được và biến môi trường đã đủ; không trả thông tin bí mật.
 */
export async function buildExportHealthPayload(env: NodeJS.ProcessEnv = process.env): Promise<ExportHealthPayload> {
  const config = loadExportApiConfig(env);
  let exporter: ExportHealthPayload['exporter'] = 'unavailable';
  try {
    const { loadViewer3DRuntimeJs } = await import('../../utils/viewer3dRuntimeBundle');
    const js = await loadViewer3DRuntimeJs();
    if (js.includes('HachihiViewer3D')) exporter = 'available';
  } catch {
    exporter = 'unavailable';
  }
  const google = loadGoogleStorageConfig(env);
  const none = config.storageMode === 'none';
  const storage: 'configured' | 'not_configured' | 'disabled' = none ? 'disabled' : google.ok ? 'configured' : 'not_configured';
  return {
    success: exporter === 'available' && (none || google.ok) && config.enabled && config.clients.length > 0,
    service: 'network-export-api',
    enabled: config.enabled,
    storageMode: config.storageMode,
    apiKeysLoaded: config.clients.length,
    exporter,
    googleDrive: storage,
    googleSheets: storage,
    version: config.apiVersion
  };
}
