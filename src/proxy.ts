import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';
import { getAuth } from '@/lib/auth/auth';
import { AUTH_ROUTES, PROTECTED_PREFIXES } from '@/constants/routes.constant';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = getSessionCookie(request);

  const isProtected = PROTECTED_PREFIXES.some(
    prefix => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isAuthRoute = AUTH_ROUTES.some(
    route => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (!isProtected && !isAuthRoute) {
    return NextResponse.next();
  }

  let isAuthenticated = false;
  if (sessionCookie) {
    const session = await getAuth()
      .api.getSession({ headers: request.headers })
      .catch(() => null);
    isAuthenticated = Boolean(session?.user);
  }

  if (isProtected && !isAuthenticated) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthRoute && isAuthenticated) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/collections/:path*',
    '/library/:path*',
    '/projects/:path*',
    '/tasks/:path*',
    '/favorites/:path*',
    '/settings/:path*',
    '/login',
    '/register',
  ],
};
