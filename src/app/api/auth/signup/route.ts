import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  DEMO_USERS_COOKIE_NAME,
  hashPassword,
  isSecureCookieRequest,
  signSessionToken,
} from '@/lib/auth/session';
import {
  createNewUser,
  getRegistryMap,
  serializeNonDemoUsers,
} from '@/lib/auth/server-registry';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body?.fullName ?? '').trim();
    const email = String(body?.email ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '');

    if (!fullName || !email || !password) {
      return NextResponse.json({ success: false, error: 'All fields are required.' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Enter a valid email address.' }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ success: false, error: 'Password must be at least 8 characters.' }, { status: 400 });
    }

    const registry = await getRegistryMap();
    if (registry.has(email)) {
      return NextResponse.json({ success: false, error: 'An account with this email already exists.' }, { status: 409 });
    }

    const user = createNewUser(fullName, email);
    const passwordHash = await hashPassword(password);
    registry.set(email, { user, passwordHash });

    const token = await signSessionToken(user);
    const response = NextResponse.json({
      success: true,
      user,
      demoMode: true,
    });

    const secureCookie = isSecureCookieRequest(request);

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      secure: secureCookie,
    });

    response.cookies.set(DEMO_USERS_COOKIE_NAME, serializeNonDemoUsers(registry), {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
      secure: secureCookie,
    });

    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request payload.' }, { status: 400 });
  }
}
