import { ExportApiError } from './exportHtmlTypes';

/**
 * Giới hạn tần suất + đồng thời THEO TỪNG INSTANCE (RAM).
 * Trên Vercel mỗi instance có bộ đếm riêng nên đây chỉ là lớp bảo vệ best-effort;
 * muốn giới hạn toàn hệ thống cần kho phân tán (xem mục 9.2 đặc tả).
 */
const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();
let inFlight = 0;

export function resetExportRateLimiter(): void {
  hits.clear();
  inFlight = 0;
}

export function acquireExportSlot(
  clientId: string,
  limitPerMin: number,
  maxConcurrent: number,
  now = Date.now()
): () => void {
  const recent = (hits.get(clientId) || []).filter(t => now - t < WINDOW_MS);
  if (recent.length >= limitPerMin) {
    const retryAfter = Math.max(1, Math.ceil((WINDOW_MS - (now - recent[0])) / 1000));
    hits.set(clientId, recent);
    throw new ExportApiError(
      429,
      'RATE_LIMITED',
      `Vượt giới hạn ${limitPerMin} request/phút.`,
      [],
      retryAfter
    );
  }
  if (inFlight >= maxConcurrent) {
    throw new ExportApiError(429, 'RATE_LIMITED', 'Máy chủ đang xử lý quá nhiều request xuất đồng thời.', [], 5);
  }
  recent.push(now);
  hits.set(clientId, recent);
  inFlight += 1;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      inFlight = Math.max(0, inFlight - 1);
    }
  };
}
