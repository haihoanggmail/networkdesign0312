import { handleTrackRequest, TRACK_MAX_BODY_BYTES } from '../trackService';
import type { HeaderMap } from '../chatTypes';

interface ServerlessReq {
  method?: string;
  body?: unknown;
  headers: HeaderMap;
  socket?: { remoteAddress?: string };
  readableEnded?: boolean;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader?: (name: string, value: string) => void;
  json: (data: unknown) => void;
}

function parseJsonBodyIfString(body: unknown): unknown {
  if (Buffer.isBuffer(body)) {
    return parseJsonBodyIfString(body.toString('utf8'));
  }
  if (typeof body !== 'string') return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

async function readStreamBody(req: ServerlessReq): Promise<{ body: unknown; rawByteLength?: number }> {
  if (req.body !== undefined) {
    return { body: parseJsonBodyIfString(req.body) };
  }
  if (typeof req.on !== 'function' || req.readableEnded) {
    return { body: undefined };
  }
  const raw = await new Promise<string>((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on?.('data', (chunk: unknown) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      total += buf.length;
      if (total <= TRACK_MAX_BODY_BYTES + 256) {
        chunks.push(buf);
      }
    });
    req.on?.('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on?.('error', () => resolve(''));
  });
  return {
    body: parseJsonBodyIfString(raw),
    rawByteLength: raw ? Buffer.byteLength(raw, 'utf8') : undefined
  };
}

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  try {
    const headers = req.headers || {};
    const contentLengthHeader = headers['content-length'];
    const headerByteLength =
      typeof contentLengthHeader === 'string' && /^\d+$/.test(contentLengthHeader)
        ? Number(contentLengthHeader)
        : undefined;

    const { body, rawByteLength } = await readStreamBody(req);
    const result = await handleTrackRequest({
      method: req.method,
      headers,
      body,
      rawByteLength: headerByteLength ?? rawByteLength,
      remoteIp: req.socket?.remoteAddress
    });

    if (typeof res.setHeader === 'function') {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader(
        'X-Track-Status',
        result.forwarded ? 'forwarded' : `skipped:${result.skipReason || 'unknown'}`
      );
    }
    res.status(result.statusCode).json(result.body);
  } catch {
    if (typeof res.setHeader === 'function') {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Track-Status', 'skipped:handler_error');
    }
    res.status(200).json({ ok: true });
  }
}
