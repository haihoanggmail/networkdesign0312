import crypto from 'node:crypto';
import type { HeaderMap } from '../chatTypes';
import { getSingleHeader, isOriginAllowed } from '../chatSecurity';
import type { AdminUser } from './adminTypes';

export const ADMIN_SESSION_COOKIE_NAME = 'hachihi_admin_session';
const SESSION_TTL_SECONDS = 4 * 60 * 60; // 4 hours
const MIN_ADMIN_SESSION_SECRET_LENGTH = 32;

const revokedTokenIds = new Map<string, number>();
let ephemeralDevSigningKey: string | null = null;

interface LoginFailureBucket {
  failedAttempts: number;
  windowStartMs: number;
  lockedUntilMs: number;
}

const DEFAULT_ADMIN_LOGIN_MAX_ATTEMPTS = 5;
const DEFAULT_ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const loginFailuresByIp = new Map<string, LoginFailureBucket>();

function pruneRevokedTokenIds(nowMs: number): void {
  if (revokedTokenIds.size === 0) return;
  for (const [jti, expMs] of revokedTokenIds.entries()) {
    if (expMs <= nowMs) {
      revokedTokenIds.delete(jti);
    }
  }
}

export function resetAdminSecurityInMemoryState(): void {
  revokedTokenIds.clear();
  loginFailuresByIp.clear();
}

export function checkAdminLoginRateLimit(
  clientIp: string,
  env: Record<string, string | undefined> = process.env,
  nowMs = Date.now()
): { allowed: true; remainingAttempts: number } | { allowed: false; retryAfterSeconds: number } {
  const key = (clientIp || 'anonymous-client').trim() || 'anonymous-client';
  const maxAttempts = Math.max(
    1,
    Number.parseInt(env.ADMIN_LOGIN_MAX_ATTEMPTS || '', 10) || DEFAULT_ADMIN_LOGIN_MAX_ATTEMPTS
  );
  const windowMs = Math.max(
    10_000,
    Number.parseInt(env.ADMIN_LOGIN_WINDOW_MS || '', 10) || DEFAULT_ADMIN_LOGIN_WINDOW_MS
  );

  const bucket = loginFailuresByIp.get(key);
  if (!bucket) {
    return { allowed: true, remainingAttempts: maxAttempts };
  }

  if (bucket.lockedUntilMs > nowMs) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.lockedUntilMs - nowMs) / 1000))
    };
  }

  if (nowMs - bucket.windowStartMs >= windowMs || bucket.lockedUntilMs > 0) {
    loginFailuresByIp.delete(key);
    return { allowed: true, remainingAttempts: maxAttempts };
  }

  return { allowed: true, remainingAttempts: Math.max(0, maxAttempts - bucket.failedAttempts) };
}

export function recordAdminLoginFailure(
  clientIp: string,
  env: Record<string, string | undefined> = process.env,
  nowMs = Date.now()
): { locked: boolean; retryAfterSeconds: number; failedAttempts: number } {
  const key = (clientIp || 'anonymous-client').trim() || 'anonymous-client';
  const maxAttempts = Math.max(
    1,
    Number.parseInt(env.ADMIN_LOGIN_MAX_ATTEMPTS || '', 10) || DEFAULT_ADMIN_LOGIN_MAX_ATTEMPTS
  );
  const windowMs = Math.max(
    10_000,
    Number.parseInt(env.ADMIN_LOGIN_WINDOW_MS || '', 10) || DEFAULT_ADMIN_LOGIN_WINDOW_MS
  );

  const existing = loginFailuresByIp.get(key);
  const active =
    existing && nowMs - existing.windowStartMs < windowMs && existing.lockedUntilMs === 0
      ? existing
      : { failedAttempts: 0, windowStartMs: nowMs, lockedUntilMs: 0 };

  active.failedAttempts += 1;
  if (active.failedAttempts >= maxAttempts) {
    active.lockedUntilMs = nowMs + windowMs;
  }
  loginFailuresByIp.set(key, active);

  return {
    locked: active.lockedUntilMs > nowMs,
    retryAfterSeconds:
      active.lockedUntilMs > nowMs ? Math.max(1, Math.ceil((active.lockedUntilMs - nowMs) / 1000)) : 0,
    failedAttempts: active.failedAttempts
  };
}

export function clearAdminLoginFailures(clientIp: string): void {
  const key = (clientIp || 'anonymous-client').trim() || 'anonymous-client';
  loginFailuresByIp.delete(key);
}

export function timingSafeEquals(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function getConfiguredAdminCredentials(
  env: Record<string, string | undefined> = process.env
): { configured: boolean; username: string; password: string } {
  const username = (env.ADMIN_USERNAME || '').trim();
  const password = env.ADMIN_PASSWORD ?? '';
  return {
    configured: Boolean(username && password.length > 0),
    username,
    password
  };
}

function isServerlessOrProd(env: Record<string, string | undefined>): boolean {
  return (
    (env.VERCEL || '').trim() === '1' ||
    (env.CF_WORKERS || '').trim() === '1' ||
    (env.NODE_ENV || '').toLowerCase() === 'production'
  );
}

export function getMissingAdminEnvVars(
  env: Record<string, string | undefined> = process.env
): string[] {
  const missing: string[] = [];
  if (!env.ADMIN_USERNAME?.trim()) missing.push('ADMIN_USERNAME');
  if (!env.ADMIN_PASSWORD) missing.push('ADMIN_PASSWORD');

  const explicitSecret = (env.ADMIN_SESSION_SECRET || '').trim();
  const isProdOrServerless = isServerlessOrProd(env);

  if (explicitSecret.length > 0 && explicitSecret.length < MIN_ADMIN_SESSION_SECRET_LENGTH) {
    missing.push('ADMIN_SESSION_SECRET (>= 32 ký tự)');
  } else if (isProdOrServerless && explicitSecret.length < MIN_ADMIN_SESSION_SECRET_LENGTH) {
    missing.push('ADMIN_SESSION_SECRET');
  }
  return missing;
}

function getSessionSigningKey(env: Record<string, string | undefined> = process.env): string | null {
  const explicitSecret = (env.ADMIN_SESSION_SECRET || '').trim();
  if (explicitSecret.length >= MIN_ADMIN_SESSION_SECRET_LENGTH) {
    return explicitSecret;
  }
  // Never accept weak (<32 chars) explicit secrets
  if (explicitSecret.length > 0) {
    return null;
  }
  // Never fall back to credentials or ephemeral keys in production / serverless runtimes
  if (isServerlessOrProd(env)) {
    return null;
  }
  // Local dev fallback: per-process cryptographically random secret (never derived from password)
  if (!ephemeralDevSigningKey) {
    ephemeralDevSigningKey = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSigningKey;
}

export function hasValidAdminSessionSecret(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(getSessionSigningKey(env));
}

export function createSignedSessionToken(
  username: string,
  env: Record<string, string | undefined> = process.env,
  nowMs = Date.now()
): string | null {
  const key = getSessionSigningKey(env);
  if (!key) return null;
  const payload = {
    u: username,
    iat: Math.floor(nowMs / 1000),
    exp: Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS,
    jti: crypto.randomBytes(12).toString('hex')
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(encodedPayload).digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export interface VerifiedSessionDetails {
  user: AdminUser;
  jti: string;
  expMs: number;
}

export function verifySignedSessionTokenDetails(
  token: string | undefined,
  env: Record<string, string | undefined> = process.env,
  nowMs = Date.now()
): VerifiedSessionDetails | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) return null;

  const key = getSessionSigningKey(env);
  if (!key) return null;

  const expectedSig = crypto.createHmac('sha256', key).update(encodedPayload).digest('base64url');
  if (!timingSafeEquals(providedSig, expectedSig)) return null;

  try {
    const rawJson = Buffer.from(encodedPayload, 'base64url').toString('utf8');
    const parsed = JSON.parse(rawJson) as { u?: unknown; exp?: unknown; jti?: unknown };
    if (
      typeof parsed.u !== 'string' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string' ||
      !parsed.jti
    ) {
      return null;
    }
    const expMs = parsed.exp * 1000;
    if (expMs <= nowMs) return null;

    pruneRevokedTokenIds(nowMs);
    if (revokedTokenIds.has(parsed.jti)) {
      return null;
    }

    // Ensure user still matches current env allowlist (immediate invalidation if Vercel env changes)
    const creds = getConfiguredAdminCredentials(env);
    if (!creds.configured || !timingSafeEquals(parsed.u, creds.username)) {
      return null;
    }

    return {
      user: { username: creds.username },
      jti: parsed.jti,
      expMs
    };
  } catch {
    return null;
  }
}

export function verifySignedSessionToken(
  token: string | undefined,
  env: Record<string, string | undefined> = process.env,
  nowMs = Date.now()
): AdminUser | null {
  return verifySignedSessionTokenDetails(token, env, nowMs)?.user ?? null;
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (name) {
      try {
        out[name] = decodeURIComponent(val);
      } catch {
        out[name] = val;
      }
    }
  }
  return out;
}

export function getAdminUserFromHeaders(
  headers: HeaderMap,
  env: Record<string, string | undefined> = process.env
): AdminUser | null {
  const cookieHeader = getSingleHeader(headers, 'cookie');
  const cookies = parseCookieHeader(cookieHeader);
  return verifySignedSessionToken(cookies[ADMIN_SESSION_COOKIE_NAME], env);
}

export async function getAdminUserFromHeadersAsync(
  headers: HeaderMap,
  env: Record<string, string | undefined> = process.env,
  nowMs = Date.now()
): Promise<AdminUser | null> {
  const cookieHeader = getSingleHeader(headers, 'cookie');
  const cookies = parseCookieHeader(cookieHeader);
  const details = verifySignedSessionTokenDetails(cookies[ADMIN_SESSION_COOKIE_NAME], env, nowMs);
  return details ? details.user : null;
}

export async function revokeAdminSessionFromHeaders(
  headers: HeaderMap,
  env: Record<string, string | undefined> = process.env,
  nowMs = Date.now()
): Promise<void> {
  const cookieHeader = getSingleHeader(headers, 'cookie');
  const cookies = parseCookieHeader(cookieHeader);
  const details = verifySignedSessionTokenDetails(cookies[ADMIN_SESSION_COOKIE_NAME], env, nowMs);
  if (!details) return;

  revokedTokenIds.set(details.jti, details.expMs);
}

function shouldUseSecureCrossSiteCookie(
  headers: HeaderMap,
  env: Record<string, string | undefined> = process.env
): boolean {
  const proto = (getSingleHeader(headers, 'x-forwarded-proto') || '').toLowerCase();
  if (proto.includes('https')) return true;
  if ((env.VERCEL || '').trim() === '1') return true;
  if ((env.CF_WORKERS || '').trim() === '1' && proto !== 'http') return true;
  if ((env.NODE_ENV || '').toLowerCase() === 'production' && !(env.APP_URL || '').startsWith('http://localhost')) {
    return true;
  }
  if ((env.APP_URL || '').toLowerCase().startsWith('https://')) return true;
  return false;
}

export function buildSessionSetCookieHeader(
  token: string,
  headers: HeaderMap,
  env: Record<string, string | undefined> = process.env
): string {
  const secure = shouldUseSecureCrossSiteCookie(headers, env);
  const secFetchSite = (getSingleHeader(headers, 'sec-fetch-site') || '').toLowerCase();
  const isSameOriginRequest = secFetchSite === 'same-origin';
  const attrs = [
    `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    !secure ? 'SameSite=Lax' : isSameOriginRequest ? 'SameSite=Lax' : 'SameSite=None',
    ...(secure ? (isSameOriginRequest ? ['Secure'] : ['Secure', 'Partitioned']) : [])
  ];
  return attrs.join('; ');
}

export function buildClearSessionCookieHeader(
  headers: HeaderMap,
  env: Record<string, string | undefined> = process.env
): string {
  const secure = shouldUseSecureCrossSiteCookie(headers, env);
  const secFetchSite = (getSingleHeader(headers, 'sec-fetch-site') || '').toLowerCase();
  const isSameOriginRequest = secFetchSite === 'same-origin';
  const attrs = [
    `${ADMIN_SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    !secure ? 'SameSite=Lax' : isSameOriginRequest ? 'SameSite=Lax' : 'SameSite=None',
    ...(secure ? (isSameOriginRequest ? ['Secure'] : ['Secure', 'Partitioned']) : [])
  ];
  return attrs.join('; ');
}

export function checkAdminOrigin(
  headers: HeaderMap,
  env: Record<string, string | undefined> = process.env,
  options?: { requireOriginOrCustomHeader?: boolean }
): boolean {
  if (!isOriginAllowed(headers, env)) {
    return false;
  }
  if (options?.requireOriginOrCustomHeader) {
    const origin = getSingleHeader(headers, 'origin');
    const customHdr = getSingleHeader(headers, 'x-requested-with');
    if (!origin && customHdr !== 'HachihiAdmin') {
      return false;
    }
  }
  return true;
}
