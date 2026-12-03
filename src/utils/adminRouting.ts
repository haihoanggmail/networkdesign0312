export type AdminSectionFailureReason = 'module_load' | 'auth_failed' | 'offline' | 'runtime';

export class AdminSectionError extends Error {
  readonly reason: AdminSectionFailureReason;

  constructor(reason: AdminSectionFailureReason, message: string, cause?: unknown) {
    super(message);
    this.name = 'AdminSectionError';
    this.reason = reason;
    if (cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = cause;
    }
  }
}

export function isAdminSectionError(error: unknown): error is AdminSectionError {
  return (
    error instanceof AdminSectionError ||
    (Boolean(error) &&
      typeof error === 'object' &&
      (error as { name?: unknown }).name === 'AdminSectionError' &&
      typeof (error as { reason?: unknown }).reason === 'string')
  );
}

export function toAdminSectionError(
  reason: AdminSectionFailureReason,
  err: unknown,
  fallbackMessage: string
): AdminSectionError {
  if (isAdminSectionError(err)) return err;
  const resolvedReason: AdminSectionFailureReason =
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : reason;
  const message =
    err instanceof Error && err.message.trim() ? err.message : fallbackMessage;
  return new AdminSectionError(resolvedReason, message, err);
}

export interface BrowserLocationLike {
  pathname?: string;
  hash?: string;
  search?: string;
}

export function normalizePathname(pathname?: string): string {
  const raw = (pathname || '/').trim() || '/';
  const collapsed = raw.replace(/\/+$/, '');
  return collapsed || '/';
}

export function isAdminLocationActive(loc?: BrowserLocationLike): boolean {
  const target =
    loc ?? (typeof window !== 'undefined' ? window.location : undefined);
  if (!target) return false;
  const pathname = normalizePathname(target.pathname);
  const hash = (target.hash || '').trim().replace(/\/+$/, '');
  const active =
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    hash === '#/admin' ||
    hash.startsWith('#/admin/');

  if (!active && (pathname.startsWith('/admin') || hash.startsWith('#/admin'))) {
    console.log('[AdminRouting][Conflict] URL starts with /admin but did not match /admin route', {
      pathname,
      hash,
      search: target.search ?? '',
      active
    });
  }
  return active;
}

export function resolveAdminReturnUrl(loc?: BrowserLocationLike): string {
  const target =
    loc ?? (typeof window !== 'undefined' ? window.location : undefined);
  if (!target) return '/';
  const pathname = normalizePathname(target.pathname);
  const search = target.search || '';
  const hash = (target.hash || '').trim();
  const normalizedHash = hash.replace(/\/+$/, '');
  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');
  const isAdminHash =
    normalizedHash === '#/admin' || normalizedHash.startsWith('#/admin/');

  if (isAdminPath) {
    return `/${search}`;
  }
  if (isAdminHash) {
    return `${pathname}${search}`;
  }
  return `${pathname}${search}${hash}`;
}
