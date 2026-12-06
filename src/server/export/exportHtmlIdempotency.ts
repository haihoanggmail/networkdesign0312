import { sha256Hex } from './exportHtmlConfig';
import { ExportApiError } from './exportHtmlTypes';

export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:\-]{1,200}$/;

/** JSON ổn định (khóa sắp xếp) để cùng một nội dung luôn cho cùng hash dù đi qua Express hay Vercel. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) {
    return `[${value.map(v => stableStringify(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter(k => obj[k] !== undefined)
    .sort();
  return `{${keys.map(k => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

export function computePayloadHash(envelope: unknown): string {
  return sha256Hex(stableStringify(envelope));
}

/** Phạm vi idempotency theo client: cùng khóa nhưng khác client không đụng nhau. */
export function computeIdempotencyScope(clientId: string, idempotencyKey: string): string {
  return sha256Hex(`${clientId}:${idempotencyKey}`);
}

export function parseIdempotencyKey(header: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(header) ? header[0] : header;
  if (raw === undefined) return undefined;
  const key = raw.trim();
  if (!key) return undefined;
  if (!IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw new ExportApiError(
      400,
      'INVALID_REQUEST',
      'Idempotency-Key không hợp lệ.',
      ['Chỉ dùng chữ, số và các ký tự . _ : - (tối đa 200 ký tự).']
    );
  }
  return key;
}
