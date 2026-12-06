import express from 'express';
import { loadExportApiConfig } from './exportHtmlConfig';
import { buildExportErrorResponse, handleExportHtmlRequest } from './exportHtmlController';
import type { ExportHttpResponse } from './exportHtmlController';
import { buildExportHealthPayload } from './exportHtmlHealth';
import { generateRequestId } from './exportHtmlFilename';
import { ExportApiError } from './exportHtmlTypes';

function send(res: express.Response, out: ExportHttpResponse): void {
  res.status(out.status);
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.send(out.body);
}

/**
 * Đăng ký route export TRƯỚC middleware express.json({ limit: '512kb' }) chung (mục 9.1 & 11.1),
 * dùng express.raw để giữ body thô và có giới hạn dung lượng riêng.
 */
export function registerExportHtmlRoutes(app: express.Express): void {
  const maxBytes = loadExportApiConfig().maxBodyBytes;
  const rawParser = express.raw({ type: () => true, limit: maxBytes });

  app.get('/api/export/health', async (_req, res) => {
    const payload = await buildExportHealthPayload();
    res.setHeader('Cache-Control', 'no-store');
    res.status(payload.success ? 200 : 503).json(payload);
  });

  app.post(
    '/api/export/html',
    (req, res, next) => {
      rawParser(req, res, (err?: unknown) => {
        if (!err) return next();
        const type = (err as { type?: string }).type;
        const apiErr =
          type === 'entity.too.large'
            ? new ExportApiError(413, 'PAYLOAD_TOO_LARGE', `JSON vượt giới hạn ${maxBytes} byte.`)
            : new ExportApiError(400, 'INVALID_REQUEST', 'Không đọc được request body.');
        send(res, buildExportErrorResponse(generateRequestId(), apiErr));
      });
    },
    async (req, res) => {
      const out = await handleExportHtmlRequest({
        method: req.method,
        headers: req.headers,
        rawBody: Buffer.isBuffer(req.body) ? req.body : undefined,
        query: req.query as Record<string, string | string[] | undefined>
      });
      send(res, out);
    }
  );

  app.all('/api/export/html', (_req, res) => {
    res.setHeader('Allow', 'POST');
    send(res, buildExportErrorResponse(generateRequestId(), new ExportApiError(405, 'METHOD_NOT_ALLOWED', 'Chỉ hỗ trợ phương thức POST.')));
  });
}
