import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth/session';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  const response = NextResponse.json({
    authenticated: Boolean(session?.user),
    user: session?.user ?? null,
    demoMode: true,
  });
  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  return response;
}
