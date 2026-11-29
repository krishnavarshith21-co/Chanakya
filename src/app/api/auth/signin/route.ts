import { NextResponse } from 'next/server';
import {
  DEMO_ACCOUNT,
  SESSION_COOKIE_NAME,
  hashPassword,
  isSecureCookieRequest,
  signSessionToken,
} from '@/lib/auth/session';
import { getRegistryMap } from '@/lib/auth/server-registry';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const useDemoAccount = body?.useDemoAccount === true;
    const rememberMe = body?.rememberMe !== false;

    const registry = await getRegistryMap();
    let userRecord;

    if (useDemoAccount) {
      if (process.env.CHANAKYA_DISABLE_DEMO === 'true') {
        return NextResponse.json(
          { success: false, error: 'Sandbox demo mode is disabled in this environment.' },
          { status: 403 },
        );
      }
      userRecord = registry.get(DEMO_ACCOUNT.email) ?? { user: DEMO_ACCOUNT.user, passwordHash: '' };
    } else {
      const email = String(body?.email ?? '').trim().toLowerCase();
      const password = String(body?.password ?? '');

      if (!email || !password) {
        return NextResponse.json({ success: false, error: 'Email and password are required.' }, { status: 400 });
      }

      const found = registry.get(email);
      if (!found) {
        return NextResponse.json({ success: false, error: 'No account found with this email.' }, { status: 401 });
      }

      const candidateHash = await hashPassword(password);
      if (candidateHash !== found.passwordHash) {
        return NextResponse.json({ success: false, error: 'Invalid password.' }, { status: 401 });
      }
      userRecord = found;
    }

    const ttl = rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 8;
    const token = await signSessionToken(userRecord.user, ttl);

    const response = NextResponse.json({
      success: true,
      user: userRecord.user,
      demoMode: true,
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: rememberMe ? ttl : undefined,
      secure: isSecureCookieRequest(request),
    });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request payload.' }, { status: 400 });
  }
}
