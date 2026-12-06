import crypto from 'node:crypto';
import { sanitizeExportBaseName } from '../../services/export/exportTypes';
import type { ExportHtmlOptions } from './exportHtmlTypes';

export const REQUEST_ID_PATTERN = /^REQ-\d{8}-[0-9A-F]{8}$/;

/** REQ-YYYYMMDD-XXXXXXXX (ngày theo UTC, 8 ký tự hex ngẫu nhiên). */
export function generateRequestId(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `REQ-${y}${m}${d}-${rand}`;
}

/** Bỏ ký tự điều khiển/đường dẫn; giới hạn độ dài để an toàn với OS và Drive. */
export function safeBaseName(projectName: unknown): string {
  const raw = typeof projectName === 'string' ? projectName : '';
  const cleaned = sanitizeExportBaseName(raw.replace(/[\u0000-\u001f\u007f]/g, ' '));
  return cleaned.length > 80 ? cleaned.slice(0, 80).replace(/_+$/g, '') || 'HACHIHI_Project' : cleaned;
}

export function viewerSuffix(contentScope: ExportHtmlOptions['contentScope']): string {
  return contentScope === '3d' ? '_3D_Viewer.html' : '_Viewer.html';
}

/** Tên file trả cho client / hiển thị: He_Thong_Mang_Viewer.html */
export function buildDownloadFilename(projectName: unknown, contentScope: ExportHtmlOptions['contentScope']): string {
  return `${safeBaseName(projectName)}${viewerSuffix(contentScope)}`;
}

export function buildJsonDriveFilename(requestId: string): string {
  return `${requestId}_Project.json`;
}

export function buildHtmlDriveFilename(
  requestId: string,
  projectName: unknown,
  contentScope: ExportHtmlOptions['contentScope']
): string {
  return `${requestId}_${safeBaseName(projectName)}${viewerSuffix(contentScope)}`;
}

/** Tên ASCII dự phòng cho header Content-Disposition (bỏ dấu tiếng Việt). */
export function asciiFallbackFilename(filename: string): string {
  return filename
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9._-]+/g, '_');
}

export function buildContentDisposition(filename: string): string {
  const fallback = asciiFallbackFilename(filename);
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
