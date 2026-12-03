import {
  handleAdminDeleteTemplate,
  handleAdminGetTemplate,
  handleAdminListTemplates,
  handleAdminRebuildCatalog,
  handleAdminRestoreTemplate,
  handleAdminTemplateHistory,
  handleAdminTemplateRevisionDetail,
  handleAdminUpsertTemplate
} from '../admin/templateAdminService';
import type { HeaderMap } from '../chatTypes';

interface ServerlessReq {
  method?: string;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
  headers: HeaderMap;
  socket?: { remoteAddress?: string };
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string | string[]) => void;
  json: (data: unknown) => void;
}

function getQueryParam(req: ServerlessReq, key: string): string | undefined {
  const val = req.query?.[key];
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  return undefined;
}

function parseJsonBodyIfString(body: unknown): unknown {
  if (typeof body !== 'string') return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

const MAX_ADMIN_BODY_BYTES = 4 * 1024 * 1024;

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  const method = (req.method || 'GET').toUpperCase();
  const headers = req.headers || {};
  const remoteIp = req.socket?.remoteAddress;
  const slug = getQueryParam(req, 'slug');
  const action = getQueryParam(req, 'action');
  const revisionId = getQueryParam(req, 'revisionId');

  if (typeof req.body === 'string' && Buffer.byteLength(req.body, 'utf8') > MAX_ADMIN_BODY_BYTES) {
    res.status(413).json({ error: 'Dung lượng gói template vượt quá giới hạn 4MB.' });
    return;
  }
  const parsedBody = parseJsonBodyIfString(req.body);

  try {
    let result;
    if (method === 'GET') {
      if (slug && action === 'history') {
        result = await handleAdminTemplateHistory({ method, headers, remoteIp }, slug);
      } else if (slug && action === 'revision') {
        result = await handleAdminTemplateRevisionDetail(
          { method, headers, remoteIp },
          slug,
          revisionId || ''
        );
      } else if (slug) {
        result = await handleAdminGetTemplate({ method, headers, remoteIp }, slug);
      } else {
        result = await handleAdminListTemplates({ method, headers, remoteIp });
      }
    } else if (method === 'POST' && action === 'rebuild') {
      result = await handleAdminRebuildCatalog({ method, headers, body: parsedBody, remoteIp });
    } else if (method === 'POST' && action === 'restore') {
      result = await handleAdminRestoreTemplate({ method, headers, body: parsedBody, remoteIp });
    } else if (method === 'POST' || method === 'PUT') {
      result = await handleAdminUpsertTemplate({ method, headers, body: parsedBody, remoteIp });
    } else if (method === 'DELETE') {
      const targetSlug =
        slug ||
        (parsedBody &&
        typeof parsedBody === 'object' &&
        typeof (parsedBody as { slug?: unknown }).slug === 'string'
          ? (parsedBody as { slug: string }).slug
          : '');
      result = await handleAdminDeleteTemplate({ method, headers, body: parsedBody, remoteIp }, targetSlug);
    } else {
      res.status(405).json({ error: 'Phương thức HTTP không được hỗ trợ.' });
      return;
    }

    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    res.status(result.statusCode).json(result.body);
  } catch (err) {
    const statusCode =
      err && typeof err === 'object' && typeof (err as { statusCode?: unknown }).statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 500;
    console.error('[/api/admin/templates] Unhandled error:', err);
    res.status(statusCode).json({
      error:
        statusCode < 500 && err instanceof Error
          ? err.message
          : 'Lỗi máy chủ khi cập nhật template.'
    });
  }
}
