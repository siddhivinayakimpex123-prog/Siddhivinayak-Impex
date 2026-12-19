import type { AuthUser } from '../types/store';

export const AUTHORIZED_ADMIN_EMAIL = 'siddhivinayakimpex123@gmail.com';

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

export function isAuthorizedAdminEmail(email: string | null | undefined): boolean {
  return normalizeEmail(email) === AUTHORIZED_ADMIN_EMAIL.toLowerCase();
}

/**
 * Hardened client-side admin check.
 * Always verifies role === 'admin', email match, and emailVerified === true.
 * Firestore security rules enforce the same verification on the server.
 */
export function isAdminUser(user: AuthUser | null | undefined): user is AuthUser {
  if (!user) return false;
  return (
    user.role === 'admin' &&
    user.emailVerified === true &&
    isAuthorizedAdminEmail(user.email)
  );
}

export function isSafeUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('blob:')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
