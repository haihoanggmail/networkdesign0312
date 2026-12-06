import { loadExportApiConfig } from '../export/exportHtmlConfig';
import { handleExportHtmlRequest } from '../export/exportHtmlController';
import type { HeaderBag } from '../export/exportHtmlController';

interface ServerlessReq {
  method?: string;
  body?: unknown;
  headers: HeaderBag;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  readableEnded?: boolean;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
}

/** Đọc stream thô khi runtime chưa parse sẵn body; dừng sớm nếu vượt giới hạn. */
async function readStream(req: ServerlessReq, limit: number): Promise<Buffer | undefined> {
  if (typeof req.on !== 'function' || req.readableEnded) return undefined;
  return new Promise<Buffer>(resolve => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on?.('data', (chunk: unknown) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      total += buf.length;
      if (total <= limit + 1) chunks.push(buf);
    });
    req.on?.('end', () => resolve(Buffer.concat(chunks)));
    req.on?.('error', () => resolve(Buffer.alloc(0)));
  });
}

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  const config = loadExportApiConfig();
  let rawBody: Buffer | string | undefined;
  let parsedBody: unknown;

  // Vercel tự parse application/json thành đối tượng -> không còn raw body; JSON gốc sẽ được
  // bảo toàn về cấu trúc/giá trị (không bảo đảm khoảng trắng hay thứ tự khóa) — xem mục 6.6 đặc tả.
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body) || typeof req.body === 'string') rawBody = req.body;
    else parsedBody = req.body;
  } else {
    rawBody = await readStream(req, config.maxBodyBytes);
  }

  let query = req.query;
  if (!query && req.url) {
    const qs = new URL(req.url, 'http://localhost').searchParams;
    query = Object.fromEntries(qs.entries());
  }

  const out = await handleExportHtmlRequest({ method: req.method, headers: req.headers || {}, rawBody, parsedBody, query });
  res.status(out.status);
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.end(out.body);
}
