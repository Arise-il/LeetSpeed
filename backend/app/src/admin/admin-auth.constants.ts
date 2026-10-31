export const ADMIN_ACCESS_TTL_SECONDS = 10 * 60;
export const ADMIN_REFRESH_TTL_SECONDS = 8 * 60 * 60;
export const ADMIN_JWT_ISSUER = 'transcendence-admin';
export const ADMIN_ACCESS_AUDIENCE = 'transcendence-admin-api';
export const ADMIN_REFRESH_AUDIENCE = 'transcendence-admin-refresh';

export interface AdminPrincipal {
  adminId: number;
  role: 'ADMIN';
}

type AdminTokenType = 'admin' | 'admin-refresh';

export interface AdminTokenPayload {
  sub: number;
  type: AdminTokenType;
  jti: string;
  exp: number;
}

export function isAdminTokenPayload(
  value: unknown,
  type: AdminTokenType,
): value is AdminTokenPayload {
  if (!value || typeof value !== 'object') return false;
  const payload = value as Record<string, unknown>;
  return (
    payload.type === type &&
    typeof payload.sub === 'number' &&
    Number.isSafeInteger(payload.sub) &&
    payload.sub > 0 &&
    typeof payload.jti === 'string' &&
    payload.jti.length > 0 &&
    typeof payload.exp === 'number' &&
    Number.isSafeInteger(payload.exp) &&
    payload.exp > 0
  );
}

export function getAdminJwtSecret(): string {
  const secret = process.env.JWT_ADMIN_SECRET;
  if (!secret?.trim()) throw new Error('JWT_ADMIN_SECRET is missing');
  return secret;
}
