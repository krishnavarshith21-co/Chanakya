import { describe, it, expect, afterEach } from 'vitest';
import {
  signSessionToken,
  verifySessionToken,
  DEMO_ACCOUNT,
  hashPassword,
  isSecureCookieRequest,
} from '@/lib/auth/session';
import nextConfig from '../../next.config';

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

describe('Vercel -> Render /api rewrite configuration', () => {
  const prevBackend = process.env.RENDER_BACKEND_URL;
  const prevRender = process.env.RENDER;
  const prevExternal = process.env.RENDER_EXTERNAL_URL;

  afterEach(() => {
    if (prevBackend === undefined) delete process.env.RENDER_BACKEND_URL;
    else process.env.RENDER_BACKEND_URL = prevBackend;
    if (prevRender === undefined) delete process.env.RENDER;
    else process.env.RENDER = prevRender;
    if (prevExternal === undefined) delete process.env.RENDER_EXTERNAL_URL;
    else process.env.RENDER_EXTERNAL_URL = prevExternal;
  });

  it('adds beforeFiles /api rewrite when RENDER_BACKEND_URL is a valid origin outside Render', async () => {
    delete process.env.RENDER;
    delete process.env.RENDER_EXTERNAL_URL;
    process.env.RENDER_BACKEND_URL = 'https://chanakya-e40s.onrender.com/';

    const rewrites = await nextConfig.rewrites?.();
    expect(rewrites).toEqual({
      beforeFiles: [
        {
          source: '/api/:path*',
          destination: 'https://chanakya-e40s.onrender.com/api/:path*',
        },
      ],
    });
  });

  it('skips rewrite on Render hosts, matching self-origin, or invalid URLs to prevent proxy loops', async () => {
    process.env.RENDER_BACKEND_URL = 'https://chanakya-e40s.onrender.com';
    process.env.RENDER = 'true';
    expect(await nextConfig.rewrites?.()).toEqual([]);

    delete process.env.RENDER;
    process.env.RENDER_EXTERNAL_URL = 'https://chanakya-e40s.onrender.com';
    expect(await nextConfig.rewrites?.()).toEqual([]);

    delete process.env.RENDER_EXTERNAL_URL;
    process.env.RENDER_BACKEND_URL = 'not-a-valid-url';
    expect(await nextConfig.rewrites?.()).toEqual([]);
  });
});
