import crypto from 'node:crypto';
import { sha256Hex } from './exportHtmlConfig';
import { ExportApiError } from './exportHtmlTypes';
import type { ExportApiClient } from './exportHtmlTypes';

export function extractBearerToken(authorization: string | string[] | undefined): string | null {
  const value = Array.isArray(authorization) ? authorization[0] : authorization;
  if (!value) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(value.trim());
  return match ? match[1] : null;
}

/**
 * Xác thực API Key. Chỉ đọc từ header Authorization (không bao giờ từ query string — mục 8.4).
 * So sánh hash SHA-256 bằng timingSafeEqual và duyệt hết danh sách client để thời gian không phụ thuộc vị trí khớp.
 */
export function authenticateClient(
  authorization: string | string[] | undefined,
  clients: ExportApiClient[]
): ExportApiClient {
  const token = extractBearerToken(authorization);
  if (!token) {
    throw new ExportApiError(401, 'UNAUTHORIZED', 'Thiếu hoặc sai định dạng header Authorization (Bearer API_KEY).');
  }
  const providedHash = Buffer.from(sha256Hex(token), 'hex');

  let matched: ExportApiClient | null = null;
  for (const client of clients) {
    const expected = Buffer.from(client.apiKeyHash, 'hex');
    if (expected.length === providedHash.length && crypto.timingSafeEqual(expected, providedHash)) {
      matched = client;
    }
  }
  if (!matched) {
    throw new ExportApiError(401, 'UNAUTHORIZED', 'API Key không hợp lệ.');
  }
  if (!matched.enabled) {
    throw new ExportApiError(403, 'FORBIDDEN', 'API Key đã bị khóa hoặc không có quyền sử dụng.');
  }
  return matched;
}
