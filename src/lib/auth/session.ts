import type { User, UserPreferences } from '@/lib/types';

export const SESSION_COOKIE_NAME = 'chanakya_session_token';
export const DEMO_USERS_COOKIE_NAME = 'chanakya_demo_registry';

// Prototype signing secret (overridable via environment variable)
const SECRET =
  process.env.CHANAKYA_AUTH_SECRET ||
  'chanakya-prototype-signing-key-2026-not-for-production';

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  animationIntensity: 'full',
  reducedMotion: false,
  notifications: true,
};

export const DEMO_ACCOUNT = {
  email: 'demo@chanakya.ai',
  password: 'chanakya2024',
  user: {
    id: 'user_demo_krishna_01',
    fullName: 'Krishna',
    email: 'demo@chanakya.ai',
    createdAt: '2026-01-15T08:00:00.000Z',
    preferences: { ...DEFAULT_PREFERENCES },
  } as User,
};

export interface SessionPayload {
  user: User;
  iat: number;
  exp: number;
  demoMode: true;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

/** Sign a session payload into a compact HMAC-SHA256 token (Edge & Node compatible). */
export async function signSessionToken(user: User, ttlSeconds = 60 * 60 * 24 * 7): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    user,
    iat: now,
    exp: now + ttlSeconds,
    demoMode: true,
  };
  const enc = new TextEncoder();
  const payloadPart = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await getHmacKey();
  const sigBuffer = await crypto.subtle.sign('HMAC', key, enc.encode(payloadPart));
  const sigPart = toBase64Url(new Uint8Array(sigBuffer));
  return `${payloadPart}.${sigPart}`;
}

/** Verify an HMAC-SHA256 session token and check expiry. Returns payload or null. */
export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token || !token.includes('.')) return null;
  const [payloadPart, sigPart] = token.split('.');
  if (!payloadPart || !sigPart) return null;

  try {
    const enc = new TextEncoder();
    const key = await getHmacKey();
    const sigBytes = fromBase64Url(sigPart);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer.slice(sigBytes.byteOffset, sigBytes.byteOffset + sigBytes.byteLength) as ArrayBuffer,
      enc.encode(payloadPart),
    );
    if (!valid) return null;

    const payloadBytes = fromBase64Url(payloadPart);
    const decoded = new TextDecoder().decode(payloadBytes);
    const payload = JSON.parse(decoded) as SessionPayload;
    if (!payload?.user?.id || !payload.exp) return null;
    if (Math.floor(Date.now() / 1000) > payload.exp) return null;

    return payload;
  } catch {
    return null;
  }
}

/** Hash password deterministically with SHA-256 for demo registry. */
export async function hashPassword(password: string): Promise<string> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(`${SECRET}:${password}`));
  return toBase64Url(new Uint8Array(digest));
}

/**
 * Determine whether cookies on this request should carry the Secure attribute.
 * Over plain HTTP localhost (including Safari on http://localhost:3000), Secure
 * cookies are rejected; behind TLS or an HTTPS proxy they remain Secure.
 */
export function isSecureCookieRequest(request: Request): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto) return forwardedProto === 'https';
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}
