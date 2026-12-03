import type { HeaderMap } from '../chatTypes';
import { extractTrustedClientIp, getSingleHeader } from '../chatSecurity';
import {
  ADMIN_SESSION_COOKIE_NAME,
  buildClearSessionCookieHeader,
  buildSessionSetCookieHeader,
  checkAdminLoginRateLimit,
  checkAdminOrigin,
  clearAdminLoginFailures,
  createSignedSessionToken,
  getAdminUserFromHeadersAsync,
  getConfiguredAdminCredentials,
  getMissingAdminEnvVars,
  hasValidAdminSessionSecret,
  parseCookieHeader,
  recordAdminLoginFailure,
  revokeAdminSessionFromHeaders,
  timingSafeEquals
} from './adminSecurity';
import type { AdminAuthStatusPayload, AdminServiceResult } from './adminTypes';
import {
  type AdminRequestInput,
  getGitHubRepoConfig,
  getTemplatesDir,
  isLocalTemplatesDirWritable,
  resolveAdminStorageMode
} from './adminTemplateShared';

export function summarizeAuthRequestHeaders(headers: HeaderMap) {
  const cookieHeader = getSingleHeader(headers, 'cookie');
  const cookies = parseCookieHeader(cookieHeader);
  return {
    origin: getSingleHeader(headers, 'origin') || null,
    host: getSingleHeader(headers, 'host') || null,
    xForwardedHost: getSingleHeader(headers, 'x-forwarded-host') || null,
    xForwardedProto: getSingleHeader(headers, 'x-forwarded-proto') || null,
    hasSessionCookie: Boolean(cookies[ADMIN_SESSION_COOKIE_NAME])
  };
}

export async function requireAdminAuth(
  req: AdminRequestInput
): Promise<{ ok: true; username: string } | { ok: false; result: AdminServiceResult }> {
  const env = req.env || process.env;
  const creds = getConfiguredAdminCredentials(env);
  const headerSummary = summarizeAuthRequestHeaders(req.headers);
  if (!creds.configured || !hasValidAdminSessionSecret(env)) {
    console.log('[AdminAuth][Server] requireAdminAuth -> 503 MISSING_ENV_VARS', {
      headers: headerSummary
    });
    return {
      ok: false,
      result: {
        statusCode: 503,
        body: { error: 'Chưa cấu hình đầy đủ ADMIN_USERNAME / ADMIN_PASSWORD / ADMIN_SESSION_SECRET trên máy chủ.' }
      }
    };
  }
  const user = await getAdminUserFromHeadersAsync(req.headers, env);
  if (!user) {
    console.log('[AdminAuth][Server] requireAdminAuth -> 401 SESSION_VALIDATION_FAILED', {
      reason: headerSummary.hasSessionCookie ? 'SESSION_TOKEN_INVALID_OR_EXPIRED' : 'NO_SESSION_COOKIE',
      headers: headerSummary
    });
    return {
      ok: false,
      result: {
        statusCode: 401,
        body: { error: 'Phiên đăng nhập Admin đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.' }
      }
    };
  }
  return { ok: true, username: user.username };
}

export async function handleAdminAuthStatus(
  req: AdminRequestInput
): Promise<AdminServiceResult<AdminAuthStatusPayload>> {
  const env = req.env || process.env;
  const templatesDir = getTemplatesDir(req);
  const creds = getConfiguredAdminCredentials(env);
  const hasSigningKey = hasValidAdminSessionSecret(env);
  const isConfigured = creds.configured && hasSigningKey;
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);
  const storageMode = resolveAdminStorageMode(writableLocalFs, github.configured);
  const user = isConfigured ? await getAdminUserFromHeadersAsync(req.headers, env) : null;

  const missingVars = getMissingAdminEnvVars(env);

  const headerSummary = summarizeAuthRequestHeaders(req.headers);
  console.log('[AdminAuth][Server] GET /api/admin/auth', {
    statusCode: 200,
    configured: isConfigured,
    missingVars,
    authenticated: Boolean(user),
    reason: !isConfigured
      ? 'MISSING_ENV_VARS'
      : !headerSummary.hasSessionCookie
      ? 'NO_SESSION_COOKIE'
      : !user
      ? 'SESSION_TOKEN_INVALID_OR_EXPIRED'
      : 'OK',
    headers: headerSummary
  });

  const isAuthenticated = Boolean(user);
  return {
    statusCode: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: {
      configured: isConfigured,
      authenticated: isAuthenticated,
      user,
      storageMode,
      githubConfigured: github.configured,
      ...(isAuthenticated && github.configured
        ? { githubRepo: `${github.owner}/${github.repo}`, githubBranch: github.branch }
        : {}),
      writableLocalFs,
      missingVars: isConfigured ? [] : missingVars
    }
  };
}

export async function handleAdminLogin(
  req: AdminRequestInput
): Promise<AdminServiceResult> {
  const env = req.env || process.env;
  const headerSummary = summarizeAuthRequestHeaders(req.headers);

  if (!checkAdminOrigin(req.headers, env, { requireOriginOrCustomHeader: true })) {
    console.log('[AdminAuth][Server] POST /api/admin/auth -> 403 ORIGIN_FORBIDDEN', {
      headers: headerSummary,
      appUrl: env.APP_URL || null
    });
    return { statusCode: 403, body: { error: 'Origin không được phép thực hiện đăng nhập Admin.' } };
  }

  const creds = getConfiguredAdminCredentials(env);
  if (!creds.configured || !hasValidAdminSessionSecret(env)) {
    const missingVars = getMissingAdminEnvVars(env);
    console.log('[AdminAuth][Server] POST /api/admin/auth -> 503 MISSING_ENV_VARS', {
      missingVars,
      headers: headerSummary
    });
    return {
      statusCode: 503,
      body: {
        error:
          'Chưa cấu hình đầy đủ tài khoản Admin hoặc ADMIN_SESSION_SECRET (tối thiểu 32 ký tự) trên máy chủ.'
      }
    };
  }

  const clientIp = extractTrustedClientIp(req.headers, req.remoteIp, env);
  const rateCheck = checkAdminLoginRateLimit(clientIp, env);
  if (!rateCheck.allowed) {
    console.warn('[AdminAuth][Server] POST /api/admin/auth -> 429 RATE_LIMITED', {
      clientIp,
      retryAfterSeconds: rateCheck.retryAfterSeconds
    });
    return {
      statusCode: 429,
      headers: {
        'Retry-After': String(rateCheck.retryAfterSeconds),
        'Cache-Control': 'no-store'
      },
      body: {
        error: `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${Math.ceil(rateCheck.retryAfterSeconds / 60)} phút.`
      }
    };
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!username || !password) {
    console.log('[AdminAuth][Server] POST /api/admin/auth -> 400 EMPTY_CREDENTIALS');
    return { statusCode: 400, body: { error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' } };
  }

  const validUser = timingSafeEquals(username, creds.username);
  const validPass = timingSafeEquals(password, creds.password);
  if (!validUser || !validPass) {
    const failure = recordAdminLoginFailure(clientIp, env);
    console.warn('[AdminAuth][Server] POST /api/admin/auth -> INVALID_CREDENTIALS', {
      clientIp,
      failedAttempts: failure.failedAttempts,
      locked: failure.locked
    });
    if (failure.locked) {
      return {
        statusCode: 429,
        headers: {
          'Retry-After': String(failure.retryAfterSeconds),
          'Cache-Control': 'no-store'
        },
        body: {
          error: `Sai thông tin quá số lần cho phép. Tài khoản tạm khóa ${Math.ceil(failure.retryAfterSeconds / 60)} phút.`
        }
      };
    }
    return {
      statusCode: 401,
      headers: { 'Cache-Control': 'no-store' },
      body: { error: 'Tên đăng nhập hoặc mật khẩu Admin không chính xác.' }
    };
  }

  clearAdminLoginFailures(clientIp);
  const token = createSignedSessionToken(creds.username, env);
  if (!token) {
    console.log('[AdminAuth][Server] POST /api/admin/auth -> 500 TOKEN_SIGN_FAILED');
    return { statusCode: 500, body: { error: 'Không thể khởi tạo phiên đăng nhập bảo mật.' } };
  }

  const templatesDir = getTemplatesDir(req);
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);
  const setCookieHeader = buildSessionSetCookieHeader(token, req.headers, env);

  console.log('[AdminAuth][Server] POST /api/admin/auth -> 200 OK', {
    username: creds.username,
    cookieAttributes: setCookieHeader.split(';').slice(1).map(s => s.trim()),
    headers: headerSummary
  });

  return {
    statusCode: 200,
    headers: {
      'Set-Cookie': setCookieHeader,
      'Cache-Control': 'no-store'
    },
    body: {
      ok: true,
      user: { username: creds.username },
      storageMode: resolveAdminStorageMode(writableLocalFs, github.configured)
    }
  };
}

export async function handleAdminLogout(
  req: AdminRequestInput
): Promise<AdminServiceResult> {
  const env = req.env || process.env;
  if (!checkAdminOrigin(req.headers, env, { requireOriginOrCustomHeader: true })) {
    return { statusCode: 403, body: { error: 'Origin không hợp lệ.' } };
  }
  await revokeAdminSessionFromHeaders(req.headers, env);
  return {
    statusCode: 200,
    headers: {
      'Set-Cookie': buildClearSessionCookieHeader(req.headers, env),
      'Cache-Control': 'no-store'
    },
    body: { ok: true }
  };
}
