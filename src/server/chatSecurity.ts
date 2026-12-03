import { HeaderMap } from './chatTypes';

export const DEFAULT_CHAT_RATE_LIMIT_PER_MIN = 15;
export const DEFAULT_CHAT_DAILY_QUOTA = 200;

interface ChatRateBucket {
  minuteWindowStartMs: number;
  minuteCount: number;
  dayKey: string;
  dayCount: number;
}

const chatRateBuckets = new Map<string, ChatRateBucket>();

export function resetChatRateLimiter(): void {
  chatRateBuckets.clear();
}

export function checkChatRateAndQuota(
  clientKey: string,
  env: Record<string, string | undefined> = process.env,
  nowMs = Date.now()
):
  | { allowed: true; remainingMinute: number; remainingDaily: number }
  | { allowed: false; retryAfterSeconds: number; reason: 'rate_limit' | 'daily_quota'; error: string } {
  const key = (clientKey || 'anonymous-client').trim() || 'anonymous-client';
  const perMinuteLimit = Math.max(
    1,
    Number.parseInt(env.GEMINI_RATE_LIMIT_PER_MIN || '', 10) || DEFAULT_CHAT_RATE_LIMIT_PER_MIN
  );
  const dailyQuota = Math.max(
    1,
    Number.parseInt(env.GEMINI_DAILY_QUOTA_PER_USER || '', 10) || DEFAULT_CHAT_DAILY_QUOTA
  );

  const dayKey = new Date(nowMs).toISOString().slice(0, 10);
  const existing = chatRateBuckets.get(key);
  const bucket: ChatRateBucket = existing
    ? { ...existing }
    : {
        minuteWindowStartMs: nowMs,
        minuteCount: 0,
        dayKey,
        dayCount: 0
      };

  if (nowMs - bucket.minuteWindowStartMs >= 60_000) {
    bucket.minuteWindowStartMs = nowMs;
    bucket.minuteCount = 0;
  }
  if (bucket.dayKey !== dayKey) {
    bucket.dayKey = dayKey;
    bucket.dayCount = 0;
  }

  if (bucket.dayCount >= dailyQuota) {
    const nextUtcMidnightMs = Date.parse(`${dayKey}T00:00:00.000Z`) + 24 * 60 * 60 * 1000;
    const retryAfterSeconds = Math.max(60, Math.ceil((nextUtcMidnightMs - nowMs) / 1000));
    chatRateBuckets.set(key, bucket);
    return {
      allowed: false,
      retryAfterSeconds,
      reason: 'daily_quota',
      error: `Bạn đã dùng hết hạn mức ${dailyQuota} lượt hỏi AI trong ngày. Vui lòng thử lại vào ngày mai.`
    };
  }

  if (bucket.minuteCount >= perMinuteLimit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((bucket.minuteWindowStartMs + 60_000 - nowMs) / 1000)
    );
    chatRateBuckets.set(key, bucket);
    return {
      allowed: false,
      retryAfterSeconds,
      reason: 'rate_limit',
      error: `Bạn gửi yêu cầu AI quá nhanh (${perMinuteLimit} lượt/phút). Vui lòng chờ ${retryAfterSeconds} giây.`
    };
  }

  bucket.minuteCount += 1;
  bucket.dayCount += 1;
  chatRateBuckets.set(key, bucket);

  return {
    allowed: true,
    remainingMinute: Math.max(0, perMinuteLimit - bucket.minuteCount),
    remainingDaily: Math.max(0, dailyQuota - bucket.dayCount)
  };
}

export function getSingleHeader(headers: HeaderMap, name: string): string | undefined {
  const lower = name.toLowerCase();
  const direct = headers[lower] ?? headers[name];
  if (typeof direct === 'string') return direct.trim() || undefined;
  if (Array.isArray(direct) && direct.length > 0) {
    return typeof direct[0] === 'string' ? direct[0].trim() || undefined : undefined;
  }
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      if (typeof v === 'string') return v.trim() || undefined;
      if (Array.isArray(v) && typeof v[0] === 'string') return v[0].trim() || undefined;
    }
  }
  return undefined;
}

function normalizeIp(raw: string | undefined): string | null {
  if (!raw) return null;
  let ip = raw.trim();
  if (!ip) return null;
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  // Reject absurdly long or non-IP values
  if (ip.length > 64 || !/^[0-9a-fA-F:.]+$/.test(ip)) return null;
  return ip;
}

/**
 * Resolves the client IP using platform/proxy-verified values first, rather than
 * blindly trusting the leftmost X-Forwarded-For entry which any client can spoof.
 */
export function extractTrustedClientIp(
  headers: HeaderMap,
  expressResolvedIp?: string,
  env: Record<string, string | undefined> = process.env
): string {
  const trustEdgeHeaders =
    (env.VERCEL || '').trim() === '1' ||
    (env.CF_WORKERS || '').trim() === '1' ||
    (env.TRUST_PROXY_HEADERS || '').trim().toLowerCase() === 'true';
  const resolved = normalizeIp(expressResolvedIp);
  const isLoopbackSocket = resolved === '127.0.0.1' || resolved === '::1';

  // When Express directly sees a non-loopback remote socket IP and proxy header trust is not explicitly enabled,
  // prefer the verified socket/Express IP so clients cannot spoof proxy headers to bypass rate limits.
  if (resolved && !isLoopbackSocket && !trustEdgeHeaders) {
    return resolved;
  }

  // 1. Platform-injected headers set by Vercel Edge / trusted reverse proxy
  const vercelFwd = getSingleHeader(headers, 'x-vercel-forwarded-for');
  if (vercelFwd) {
    const first = normalizeIp(vercelFwd.split(',')[0]);
    if (first) return first;
  }

  if (trustEdgeHeaders) {
    const cfIp = normalizeIp(getSingleHeader(headers, 'cf-connecting-ip'));
    if (cfIp) return cfIp;

    const realIp = normalizeIp(getSingleHeader(headers, 'x-real-ip'));
    if (realIp) return realIp;
  }

  // 2. Express `req.ip` when available and non-loopback
  if (resolved && !isLoopbackSocket) {
    return resolved;
  }

  // 3. Rightmost external IP in X-Forwarded-For (closest hop appended by edge proxy)
  const xff = getSingleHeader(headers, 'x-forwarded-for');
  if (xff) {
    const parts = xff.split(',').map(p => normalizeIp(p)).filter((p): p is string => Boolean(p));
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  return resolved || 'anonymous-client';
}

/**
 * Normalizes and checks Origin against Host + configured APP_URL + ALLOWED_ORIGINS allowlist.
 * Note: Origin checking mitigates browser CSRF/cross-origin abuse; never rely on Origin as sole auth.
 */
export function isOriginAllowed(
  headers: HeaderMap,
  env: Record<string, string | undefined> = process.env
): boolean {
  const origin = getSingleHeader(headers, 'origin');
  if (!origin) {
    const secFetchSite = getSingleHeader(headers, 'sec-fetch-site')?.toLowerCase();
    if (secFetchSite === 'cross-site') {
      return false;
    }
    return true; // Same-origin fetch without Origin header or server-to-server call
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  const forwardedHost = getSingleHeader(headers, 'x-forwarded-host');
  const directHost = getSingleHeader(headers, 'host');
  const allowedHosts = new Set<string>();
  for (const hostHeader of [forwardedHost, directHost]) {
    if (!hostHeader) continue;
    for (const item of hostHeader.split(',')) {
      const normalized = item.trim().toLowerCase();
      if (normalized) allowedHosts.add(normalized);
    }
  }
  if (allowedHosts.has(parsedOrigin.host.toLowerCase())) {
    return true;
  }

  const candidates: string[] = [];
  const configuredAppUrl = env.APP_URL?.trim();
  if (configuredAppUrl && configuredAppUrl !== 'MY_APP_URL') {
    candidates.push(configuredAppUrl);
  }
  const extraOrigins = env.ALLOWED_ORIGINS?.trim();
  if (extraOrigins) {
    for (const item of extraOrigins.split(',')) {
      const trimmed = item.trim();
      if (trimmed) candidates.push(trimmed);
    }
  }

  for (const candidate of candidates) {
    try {
      const candidateOrigin = new URL(candidate).origin;
      if (parsedOrigin.origin === candidateOrigin) return true;
    } catch {
      // ignore malformed env URL
    }
  }

  return false;
}

export function classifyAndSanitizeAiError(err: unknown): { statusCode: number; error: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const upper = raw.toUpperCase();

  if (
    upper.includes('GEMINI_TIMEOUT') ||
    upper.includes('ABORT') ||
    upper.includes('DEADLINE_EXCEEDED') ||
    upper.includes('ETIMEDOUT')
  ) {
    return {
      statusCode: 504,
      error: 'Trợ lý AI phản hồi quá thời gian cho phép (timeout). Vui lòng thử lại hoặc rút gọn câu hỏi.'
    };
  }

  if (
    upper.includes('API_KEY_EXPIRED') ||
    (upper.includes('API KEY') && upper.includes('EXPIRED')) ||
    (upper.includes('KEY') && upper.includes('EXPIRED'))
  ) {
    return {
      statusCode: 403,
      error: 'GEMINI_API_KEY đã hết hạn. Vui lòng cập nhật khóa API mới trên máy chủ.'
    };
  }

  if (upper.includes('429') || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return {
      statusCode: 429,
      error: 'GEMINI_API_KEY đã hết hạn mức sử dụng (quota) hoặc đang bị giới hạn tần suất (429).'
    };
  }

  if (
    upper.includes('401') ||
    upper.includes('403') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('API KEY')
  ) {
    return {
      statusCode: 403,
      error: 'GEMINI_API_KEY không hợp lệ hoặc bị từ chối quyền truy cập.'
    };
  }

  if (
    upper.includes('404') ||
    upper.includes('NOT_FOUND') ||
    (upper.includes('MODEL') && upper.includes('NOT FOUND'))
  ) {
    return {
      statusCode: 502,
      error: 'Mô hình Gemini cấu hình trên máy chủ chưa khả dụng. Vui lòng kiểm tra GEMINI_MODEL / GEMINI_MODEL_FAST.'
    };
  }

  return {
    statusCode: 500,
    error: 'Không thể xử lý yêu cầu trợ lý AI vào lúc này. Vui lòng thử lại sau.'
  };
}
