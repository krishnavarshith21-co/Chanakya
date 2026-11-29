import { describe, it, expect } from 'vitest';
import {
  signSessionToken,
  verifySessionToken,
  DEMO_ACCOUNT,
  hashPassword,
  isSecureCookieRequest,
} from '@/lib/auth/session';

describe('Server Auth Session Signing', () => {
  it('signs and verifies valid session tokens', async () => {
    const token = await signSessionToken(DEMO_ACCOUNT.user);
    const verified = await verifySessionToken(token);
    expect(verified?.user.email).toBe('demo@chanakya.ai');
    expect(verified?.user.fullName).toBe('Krishna');
  });

  it('rejects tampered or expired session tokens', async () => {
    const token = await signSessionToken(DEMO_ACCOUNT.user);
    const tampered = token.slice(0, -3) + 'xyz';
    expect(await verifySessionToken(tampered)).toBeNull();

    const expired = await signSessionToken(DEMO_ACCOUNT.user, -10);
    expect(await verifySessionToken(expired)).toBeNull();
  });

  it('produces deterministic password hashes', async () => {
    const h1 = await hashPassword('chanakya2024');
    const h2 = await hashPassword('chanakya2024');
    const h3 = await hashPassword('wrong');
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it('sets Secure cookies only on HTTPS / HTTPS-forwarded requests for Safari HTTP localhost compatibility', () => {
    const localHttp = new Request('http://localhost:3000/api/auth/signin');
    expect(isSecureCookieRequest(localHttp)).toBe(false);

    const directHttps = new Request('https://chanakya.example/api/auth/signin');
    expect(isSecureCookieRequest(directHttps)).toBe(true);

    const proxiedHttps = new Request('http://localhost:3000/api/auth/signin', {
      headers: { 'x-forwarded-proto': 'https' },
    });
    expect(isSecureCookieRequest(proxiedHttps)).toBe(true);
  });
});
