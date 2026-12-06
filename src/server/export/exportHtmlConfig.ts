import crypto from 'node:crypto';
import { APP_VERSION } from '../../config/appInfo';
import type { ExportContentScope } from '../../services/export/exportTypes';
import type { ExportApiClient, ExportApiConfig } from './exportHtmlTypes';

const ALL_SCOPES: ExportContentScope[] = ['2d', '3d', 'both'];

export function sha256Hex(value: string | Buffer): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function toPositiveInt(raw: string | undefined, fallback: number, min = 1): number {
  if (!raw || !/^\d+$/.test(raw.trim())) return fallback;
  const n = Number(raw.trim());
  return Number.isSafeInteger(n) && n >= min ? n : fallback;
}

/**
 * EXPORT_API_KEYS_JSON chấp nhận hai dạng cho mỗi client:
 *   "ODOO_PRODUCTION": "secret-thuan"
 *   "ODOO_PRODUCTION": "sha256:<hex>"                      (khuyến nghị — không giữ khóa gốc trong env)
 *   "ODOO_PRODUCTION": { "key"|"hash": "...", "enabled": false, "rateLimit": 10, "allowedScopes": ["2d"] }
 */
export function parseApiClients(rawJson: string | undefined, defaultRateLimit: number): ExportApiClient[] {
  if (!rawJson || !rawJson.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return [];
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];

  const clients: ExportApiClient[] = [];
  for (const [clientId, entry] of Object.entries(parsed as Record<string, unknown>)) {
    if (!/^[A-Za-z0-9_.-]{1,64}$/.test(clientId)) continue;

    let secret: string | undefined;
    let hash: string | undefined;
    let enabled = true;
    let rateLimit = defaultRateLimit;
    let allowedScopes = ALL_SCOPES;

    if (typeof entry === 'string') {
      secret = entry;
    } else if (entry && typeof entry === 'object') {
      const o = entry as Record<string, unknown>;
      if (typeof o.key === 'string') secret = o.key;
      if (typeof o.hash === 'string') hash = o.hash;
      if (o.enabled === false) enabled = false;
      if (typeof o.rateLimit === 'number' && Number.isInteger(o.rateLimit) && o.rateLimit > 0) {
        rateLimit = o.rateLimit;
      }
      if (Array.isArray(o.allowedScopes)) {
        const filtered = o.allowedScopes.filter((s): s is ExportContentScope =>
          ALL_SCOPES.includes(s as ExportContentScope)
        );
        if (filtered.length > 0) allowedScopes = filtered;
      }
    }

    if (secret && secret.startsWith('sha256:')) {
      hash = secret.slice('sha256:'.length);
      secret = undefined;
    }
    let apiKeyHash: string | undefined;
    if (hash && /^[a-f0-9]{64}$/i.test(hash)) apiKeyHash = hash.toLowerCase();
    else if (secret && secret.length >= 16) apiKeyHash = sha256Hex(secret);
    // Khóa quá ngắn (<16 ký tự) bị bỏ qua có chủ đích để tránh cấu hình yếu.
    if (!apiKeyHash) continue;

    clients.push({ clientId, apiKeyHash, enabled, rateLimit, allowedScopes });
  }
  return clients;
}

export function loadExportApiConfig(env: NodeJS.ProcessEnv = process.env): ExportApiConfig {
  const defaultRateLimit = toPositiveInt(env.EXPORT_API_RATE_LIMIT, 30);
  const onVercel = Boolean(env.VERCEL);
  return {
    enabled: (env.EXPORT_API_ENABLED || '').trim().toLowerCase() === 'true',
    // Mặc định 'google' (đúng đặc tả: chỉ báo thành công khi đã lưu Drive + ghi Sheets). 'none' phải bật chủ động.
    storageMode: (env.EXPORT_API_STORAGE_MODE || '').trim().toLowerCase() === 'none' ? 'none' : 'google',
    clients: parseApiClients(env.EXPORT_API_KEYS_JSON, defaultRateLimit),
    maxBodyBytes: toPositiveInt(env.EXPORT_API_MAX_BODY_BYTES, 10 * 1024 * 1024),
    maxHtmlBytes: toPositiveInt(env.EXPORT_API_MAX_HTML_BYTES, 40 * 1024 * 1024),
    defaultRateLimit,
    maxConcurrent: toPositiveInt(env.EXPORT_API_MAX_CONCURRENT, 4),
    timeoutMs: toPositiveInt(env.EXPORT_API_TIMEOUT_MS, 120_000, 1000),
    apiVersion: (env.API_VERSION || '1.0.0').trim(),
    exporterVersion: (env.EXPORTER_VERSION || APP_VERSION).trim(),
    // Vercel Functions giới hạn body response ~4.5MB; chừa biên an toàn.
    maxResponseBytes: onVercel ? 4_400_000 : undefined
  };
}
