import { handleHtmlApi } from '../export/htmlApi';
import { Buffer as NodeBuffer } from 'node:buffer';
import {
  handleAdminAuthStatus,
  handleAdminDeleteTemplate,
  handleAdminGetTemplate,
  handleAdminListTemplates,
  handleAdminLogin,
  handleAdminLogout,
  handleAdminRebuildCatalog,
  handleAdminRestoreTemplate,
  handleAdminTemplateHistory,
  handleAdminTemplateRevisionDetail,
  handleAdminUpsertTemplate
} from '../admin/templateAdminService';
import { buildHealthPayload, handleChatRequest } from '../chatService';
import { MAX_CHAT_BODY_BYTES, type HeaderMap } from '../chatTypes';
import { handleTrackRequest, TRACK_MAX_BODY_BYTES } from '../trackService';

if (typeof globalThis.Buffer === 'undefined') {
  (globalThis as { Buffer?: typeof NodeBuffer }).Buffer = NodeBuffer;
}

export interface WorkerAssetsFetcher {
  fetch(input: Request | URL | string, init?: RequestInit): Promise<Response>;
}

export interface CloudflareRequestCf {
  country?: string;
  city?: string;
}

export interface CloudflareWorkerEnv {
  ASSETS?: WorkerAssetsFetcher;
  [key: string]: unknown;
}

export interface CloudflareExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const MAX_ADMIN_AUTH_BODY_BYTES = 64 * 1024;
const MAX_ADMIN_TEMPLATE_BODY_BYTES = 4 * 1024 * 1024;

const KNOWN_WORKER_ENV_KEYS = [
  'ADMIN_USERNAME',
  'ADMIN_PASSWORD',
  'ADMIN_SESSION_SECRET',
  'ADMIN_LOGIN_MAX_ATTEMPTS',
  'ADMIN_LOGIN_WINDOW_MS',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'GEMINI_MODEL_FAST',
  'GEMINI_RATE_LIMIT_PER_MIN',
  'GEMINI_DAILY_QUOTA_PER_USER',
  'GITHUB_TOKEN',
  'GITHUB_OWNER',
  'GITHUB_REPO',
  'GITHUB_BRANCH',
  'URL_SHEET',
  'SERECT_SHEET',
  'SECRET_SHEET',
  'TRUST_PROXY_HEADERS',
  'APP_URL',
  'ALLOWED_ORIGINS',
  'NODE_ENV',
  'CF_WORKERS',
  'VERCEL'
] as const;

function normalizeWorkerEnv(rawEnv: CloudflareWorkerEnv | undefined): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  if (rawEnv) {
    for (const [key, value] of Object.entries(rawEnv)) {
      if (typeof value === 'string') {
        out[key] = value;
      }
    }
    for (const key of KNOWN_WORKER_ENV_KEYS) {
      if (out[key] === undefined) {
        const directVal = rawEnv[key];
        if (typeof directVal === 'string') {
          out[key] = directVal;
        }
      }
    }
  }
  out.CF_WORKERS = '1';
  if (!out.NODE_ENV) {
    out.NODE_ENV = 'production';
  }
  return out;
}

function normalizeWorkerHeaders(request: Request, url: URL): HeaderMap {
  const headers: HeaderMap = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  if (!headers['host'] && url.host) {
    headers['host'] = url.host;
  }
  if (!headers['x-forwarded-proto']) {
    headers['x-forwarded-proto'] = url.protocol.replace(':', '') || 'https';
  }

  const cf = (request as Request & { cf?: CloudflareRequestCf }).cf;
  if (cf) {
    if (typeof cf.country === 'string' && cf.country.trim() && !headers['cf-ipcountry']) {
      headers['cf-ipcountry'] = cf.country.trim();
    }
    if (
      typeof cf.city === 'string' &&
      cf.city.trim() &&
      !headers['cf-ipcity'] &&
      !headers['x-vercel-ip-city']
    ) {
      headers['cf-ipcity'] = cf.city.trim();
    }
  }

  return headers;
}

async function readLimitedJsonBody(
  request: Request,
  maxBytes: number
): Promise<{ tooLarge: true } | { tooLarge: false; body: unknown; rawByteLength: number }> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader && /^\d+$/.test(contentLengthHeader.trim())) {
    if (Number(contentLengthHeader.trim()) > maxBytes) {
      return { tooLarge: true };
    }
  }

  const rawBuffer = await request.arrayBuffer();
  const rawByteLength = rawBuffer.byteLength;
  if (rawByteLength > maxBytes) {
    return { tooLarge: true };
  }
  if (rawByteLength === 0) {
    return { tooLarge: false, body: undefined, rawByteLength: 0 };
  }

  const text = new TextDecoder('utf-8', { fatal: false }).decode(rawBuffer);
  try {
    return { tooLarge: false, body: JSON.parse(text), rawByteLength };
  } catch {
    return { tooLarge: false, body: text, rawByteLength };
  }
}

function jsonResponse(
  statusCode: number,
  body: unknown,
  extraHeaders?: Record<string, string | string[]>
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff'
  });

  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      if (Array.isArray(value)) {
        headers.delete(key);
        for (const item of value) {
          headers.append(key, item);
        }
      } else if (typeof value === 'string') {
        headers.set(key, value);
      }
    }
  }

  return new Response(JSON.stringify(body), {
    status: statusCode,
    headers
  });
}

async function handleApiHealth(
  request: Request,
  env: Record<string, string | undefined>
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return jsonResponse(405, { error: 'Method Not Allowed' }, { Allow: 'GET, HEAD' });
  }
  const payload = buildHealthPayload(undefined, env);
  if (method === 'HEAD') {
    return new Response(null, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store'
      }
    });
  }
  return jsonResponse(200, payload, { 'Cache-Control': 'no-store' });
}

async function handleApiTrack(
  request: Request,
  headers: HeaderMap,
  remoteIp: string | undefined,
  env: Record<string, string | undefined>
): Promise<Response> {
  try {
    const parsed = await readLimitedJsonBody(request, TRACK_MAX_BODY_BYTES);
    if (parsed.tooLarge) {
      return jsonResponse(200, { ok: true });
    }
    const result = await handleTrackRequest({
      method: request.method,
      headers,
      body: parsed.body,
      rawByteLength: parsed.rawByteLength,
      remoteIp,
      env
    });
    return jsonResponse(result.statusCode, result.body, {
      'Cache-Control': 'no-store',
      'X-Track-Status': result.forwarded ? 'forwarded' : `skipped:${result.skipReason || 'unknown'}`
    });
  } catch {
    return jsonResponse(200, { ok: true });
  }
}

async function handleApiGeminiChat(
  request: Request,
  headers: HeaderMap,
  remoteIp: string | undefined,
  env: Record<string, string | undefined>
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (method !== 'POST') {
    return jsonResponse(405, { error: 'Method Not Allowed' }, { Allow: 'POST' });
  }

  const parsed = await readLimitedJsonBody(request, MAX_CHAT_BODY_BYTES);
  if (parsed.tooLarge) {
    return jsonResponse(413, {
      error: `Dung lượng yêu cầu vượt quá giới hạn ${Math.round(MAX_CHAT_BODY_BYTES / 1024)}KB.`
    });
  }

  const result = await handleChatRequest({
    method,
    headers,
    body: parsed.body,
    rawByteLength: parsed.rawByteLength,
    remoteIp,
    env
  });

  return jsonResponse(result.statusCode, result.body, result.headers);
}

async function handleApiAdminAuth(
  request: Request,
  url: URL,
  headers: HeaderMap,
  remoteIp: string | undefined,
  env: Record<string, string | undefined>
): Promise<Response> {
  const method = request.method.toUpperCase();
  const action = url.searchParams.get('action') || undefined;

  const sendAdminAuthJson = (
    statusCode: number,
    body: unknown,
    extraHeaders?: Record<string, string | string[]>
  ) =>
    jsonResponse(statusCode, body, {
      'Cache-Control': 'no-store',
      ...(extraHeaders || {})
    });

  try {
    if (method === 'GET') {
      const result = await handleAdminAuthStatus({ method, headers, remoteIp, env });
      return sendAdminAuthJson(result.statusCode, result.body, result.headers);
    }

    if (method === 'DELETE' || (method === 'POST' && action === 'logout')) {
      const result = await handleAdminLogout({ method, headers, remoteIp, env });
      return sendAdminAuthJson(result.statusCode, result.body, result.headers);
    }

    if (method === 'POST') {
      const parsed = await readLimitedJsonBody(request, MAX_ADMIN_AUTH_BODY_BYTES);
      if (parsed.tooLarge) {
        return sendAdminAuthJson(413, { error: 'Dữ liệu đăng nhập vượt quá giới hạn cho phép.' });
      }
      const result = await handleAdminLogin({
        method,
        headers,
        body: parsed.body,
        remoteIp,
        env
      });
      return sendAdminAuthJson(result.statusCode, result.body, result.headers);
    }

    return sendAdminAuthJson(405, { error: 'Phương thức HTTP không được hỗ trợ.' });
  } catch (err) {
    console.error('[/api/admin/auth] Unhandled error:', err);
    return sendAdminAuthJson(500, { error: 'Lỗi máy chủ khi xử lý xác thực Admin.' });
  }
}

async function handleApiAdminTemplates(
  request: Request,
  url: URL,
  headers: HeaderMap,
  remoteIp: string | undefined,
  env: Record<string, string | undefined>,
  assetsFetcher?: WorkerAssetsFetcher
): Promise<Response> {
  const method = request.method.toUpperCase();
  const slug = url.searchParams.get('slug') || undefined;
  const action = url.searchParams.get('action') || undefined;
  const revisionId = url.searchParams.get('revisionId') || undefined;

  const assetLoader = assetsFetcher
    ? async (assetPathname: string) => {
        try {
          const targetUrl = new URL(assetPathname, url.origin);
          return await assetsFetcher.fetch(new Request(targetUrl.toString()));
        } catch {
          return null;
        }
      }
    : undefined;

  try {
    if (method === 'GET') {
      let result;
      if (slug && action === 'history') {
        result = await handleAdminTemplateHistory({ method, headers, remoteIp, env }, slug);
      } else if (slug && action === 'revision') {
        result = await handleAdminTemplateRevisionDetail(
          { method, headers, remoteIp, env },
          slug,
          revisionId || ''
        );
      } else if (slug) {
        result = await handleAdminGetTemplate({ method, headers, remoteIp, env, assetLoader }, slug);
      } else {
        result = await handleAdminListTemplates({ method, headers, remoteIp, env, assetLoader });
      }
      return jsonResponse(result.statusCode, result.body, {
        'Cache-Control': 'no-store',
        ...(result.headers || {})
      });
    }

    let parsedBody: unknown;
    if (method === 'POST' || method === 'PUT' || method === 'DELETE') {
      const parsed = await readLimitedJsonBody(request, MAX_ADMIN_TEMPLATE_BODY_BYTES);
      if (parsed.tooLarge) {
        return jsonResponse(413, { error: 'Dung lượng gói template vượt quá giới hạn 4MB.' });
      }
      parsedBody = parsed.body;
    }

    let result;
    if (method === 'POST' && action === 'rebuild') {
      result = await handleAdminRebuildCatalog({ method, headers, body: parsedBody, remoteIp, env });
    } else if (method === 'POST' && action === 'restore') {
      result = await handleAdminRestoreTemplate({ method, headers, body: parsedBody, remoteIp, env });
    } else if (method === 'POST' || method === 'PUT') {
      result = await handleAdminUpsertTemplate({ method, headers, body: parsedBody, remoteIp, env });
    } else if (method === 'DELETE') {
      const targetSlug =
        slug ||
        (parsedBody &&
        typeof parsedBody === 'object' &&
        typeof (parsedBody as { slug?: unknown }).slug === 'string'
          ? (parsedBody as { slug: string }).slug
          : '');
      result = await handleAdminDeleteTemplate(
        { method, headers, body: parsedBody, remoteIp, env },
        targetSlug
      );
    } else {
      return jsonResponse(405, { error: 'Phương thức HTTP không được hỗ trợ.' });
    }

    return jsonResponse(result.statusCode, result.body, result.headers);
  } catch (err) {
    const statusCode =
      err && typeof err === 'object' && typeof (err as { statusCode?: unknown }).statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 500;
    console.error('[/api/admin/templates] Unhandled error:', err);
    return jsonResponse(statusCode, {
      error:
        statusCode < 500 && err instanceof Error
          ? err.message
          : 'Lỗi máy chủ khi cập nhật template.'
    });
  }
}

const worker = {
  async fetch(
    request: Request,
    rawEnv: CloudflareWorkerEnv = {},
    _ctx?: CloudflareExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.hostname.toLowerCase() === 'www.hachihi.vn') {
      const canonicalUrl = `https://hachihi.vn${url.pathname}${url.search}`;
      return Response.redirect(canonicalUrl, 301);
    }

    const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

    if (pathname.startsWith('/api/')) {
      const env = normalizeWorkerEnv(rawEnv);
      const headers = normalizeWorkerHeaders(request, url);
      const remoteIp = request.headers.get('cf-connecting-ip')?.trim() || undefined;

      if (pathname === '/api/v1/export/html' || pathname === '/api/v1/project/validate') {
        return handleHtmlApi(request, { EXPORT_API_KEY: env.EXPORT_API_KEY, EXPORT_MAX_REQUESTS_PER_MIN: env.EXPORT_MAX_REQUESTS_PER_MIN }, async () => {
          const assetUrl = new URL('/assets/viewer-3d-runtime.js', request.url);
          const asset = rawEnv.ASSETS ? await rawEnv.ASSETS.fetch(new Request(assetUrl)) : await fetch(assetUrl);
          if (!asset.ok) throw new Error('Runtime asset unavailable');
          return asset.text();
        });
      }
      if (pathname === '/api/health') {
        return handleApiHealth(request, env);
      }
      if (pathname === '/api/track') {
        return handleApiTrack(request, headers, remoteIp, env);
      }
      if (pathname === '/api/gemini/chat') {
        return handleApiGeminiChat(request, headers, remoteIp, env);
      }
      if (pathname === '/api/admin/auth') {
        return handleApiAdminAuth(request, url, headers, remoteIp, env);
      }
      if (pathname === '/api/admin/templates') {
        return handleApiAdminTemplates(request, url, headers, remoteIp, env, rawEnv?.ASSETS);
      }

      return jsonResponse(404, { error: 'API endpoint not found.' });
    }

    if (rawEnv?.ASSETS) {
      return rawEnv.ASSETS.fetch(request);
    }

    return new Response('Static assets binding (ASSETS) is not configured.', { status: 404 });
  }
};

export default worker;
