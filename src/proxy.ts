import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth/session';

const AUTH_PAGES = ['/signin', '/signup', '/forgot-password'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  const isAuthenticated = Boolean(session?.user);

  // Authenticated users visiting `/` or auth pages must go directly to `/app`
  if (isAuthenticated && (pathname === '/' || AUTH_PAGES.includes(pathname))) {
    const response = NextResponse.redirect(new URL('/app', request.url));
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    return response;
  }

  // Unauthenticated users visiting `/app` or `/app/*` must redirect to `/signin`
  if (!isAuthenticated && (pathname === '/app' || pathname.startsWith('/app/'))) {
    const signInUrl = new URL('/signin', request.url);
    signInUrl.searchParams.set('redirect', pathname);
    const response = NextResponse.redirect(signInUrl);
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    return response;
  }

  const response = NextResponse.next();

  // Prevent browser back-button bfcache / disk cache exposure on protected routes & auth routes
  if (pathname === '/' || pathname === '/app' || pathname.startsWith('/app/') || AUTH_PAGES.includes(pathname)) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    response.headers.set('Pragma', 'no-cache');
  }

  return response;
}

export const config = {
  matcher: ['/', '/signin', '/signup', '/forgot-password', '/app/:path*'],
};
