import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  DEMO_USERS_COOKIE_NAME,
  isSecureCookieRequest,
  verifySessionToken,
  signSessionToken,
} from '@/lib/auth/session';
import { getRegistryMap, serializeNonDemoUsers } from '@/lib/auth/server-registry';

export async function PATCH(request: Request) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session?.user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const updatedUser = {
      ...session.user,
      fullName: typeof body?.fullName === 'string' && body.fullName.trim()
        ? body.fullName.trim()
        : session.user.fullName,
      preferences: {
        ...session.user.preferences,
        ...(body?.preferences ?? {}),
      },
    };

    const registry = await getRegistryMap();
    const existing = registry.get(updatedUser.email);
    if (existing) {
      registry.set(updatedUser.email, { ...existing, user: updatedUser });
    }

    const newToken = await signSessionToken(updatedUser);
    const response = NextResponse.json({ success: true, user: updatedUser });
    const secureCookie = isSecureCookieRequest(request);
    response.cookies.set(SESSION_COOKIE_NAME, newToken, {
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
    return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
  }
}
