import crypto from 'node:crypto';
import { GoogleApiError, googleErrorFromResponse } from './googleErrorHandler';

export const GOOGLE_SCOPES = [
  // Cần scope `drive` đầy đủ vì thư mục gốc do quản trị viên tạo sẵn và chia sẻ cho Service Account
  // (scope drive.file chỉ thấy file do chính ứng dụng tạo).
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/spreadsheets'
].join(' ');

const ALLOWED_TOKEN_HOSTS = new Set(['oauth2.googleapis.com', 'www.googleapis.com']);

export interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
  token_uri: string;
}

export function parseServiceAccountCredentials(base64: string): ServiceAccountCredentials {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(Buffer.from(base64, 'base64').toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 không giải mã được thành JSON.');
  }
  const email = parsed.client_email;
  const key = parsed.private_key;
  if (typeof email !== 'string' || typeof key !== 'string' || !key.includes('PRIVATE KEY')) {
    throw new Error('Service Account JSON thiếu client_email hoặc private_key.');
  }
  const tokenUri = typeof parsed.token_uri === 'string' ? parsed.token_uri : 'https://oauth2.googleapis.com/token';
  let host = '';
  try {
    const u = new URL(tokenUri);
    host = u.protocol === 'https:' ? u.hostname : '';
  } catch {
    host = '';
  }
  if (!ALLOWED_TOKEN_HOSTS.has(host)) {
    throw new Error('token_uri của Service Account không thuộc Google.');
  }
  return { client_email: email, private_key: key, token_uri: tokenUri };
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

export function signServiceAccountJwt(
  creds: ServiceAccountCredentials,
  nowSec: number,
  subject?: string
): string {
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims: Record<string, unknown> = {
    iss: creds.client_email,
    scope: GOOGLE_SCOPES,
    aud: creds.token_uri,
    iat: nowSec,
    exp: nowSec + 3600
  };
  if (subject) claims.sub = subject;
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const signature = crypto.createSign('RSA-SHA256').update(unsigned).sign(creds.private_key);
  return `${unsigned}.${b64url(signature)}`;
}

export interface TokenProviderDeps {
  fetchFn?: typeof fetch;
  now?: () => number;
}

/** Lấy & cache access token (OAuth2 JWT bearer). Token chỉ nằm trong RAM, không bao giờ được log. */
export class GoogleTokenProvider {
  private cached: { token: string; expiresAtMs: number } | null = null;
  private inflight: Promise<string> | null = null;
  private readonly fetchFn: typeof fetch;
  private readonly now: () => number;

  constructor(
    private readonly creds: ServiceAccountCredentials,
    private readonly subject?: string,
    deps: TokenProviderDeps = {}
  ) {
    this.fetchFn = deps.fetchFn ?? fetch;
    this.now = deps.now ?? Date.now;
  }

  async getAccessToken(): Promise<string> {
    if (this.cached && this.cached.expiresAtMs - 60_000 > this.now()) return this.cached.token;
    if (!this.inflight) {
      this.inflight = this.fetchToken().finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  private async fetchToken(): Promise<string> {
    const assertion = signServiceAccountJwt(this.creds, Math.floor(this.now() / 1000), this.subject);
    let res: Response;
    try {
      res = await this.fetchFn(this.creds.token_uri, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion
        }).toString(),
        signal: AbortSignal.timeout(15_000)
      });
    } catch (err) {
      throw new GoogleApiError('lấy access token', undefined, 'network', err);
    }
    if (!res.ok) throw await googleErrorFromResponse('lấy access token', res);
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) throw new GoogleApiError('lấy access token', res.status, 'empty_token');
    this.cached = {
      token: data.access_token,
      expiresAtMs: this.now() + Math.max(60, data.expires_in ?? 3600) * 1000
    };
    return data.access_token;
  }
}
