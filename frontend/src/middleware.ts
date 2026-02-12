import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { locales } from './i18n';

// Create the next-intl middleware
const intlMiddleware = createMiddleware({
  locales: locales,
  defaultLocale: 'en',
  localePrefix: 'always'
});

export default function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Define protected routes
  // Only specific paths require login. Root/Landing is public.
  // Matches: /dashboard, /map, /settings, etc. with optional locale prefix
  const protectedPathRegex = /^\/(?:(en|de|fr)\/)?(?:dashboard|map|settings|assessments|team|chat|profile)(?:\/.*)?$/;
  
  // Auth routes (login, register, etc.)
  const isAuthRoute = /^\/(?:(en|de|fr)\/)?auth\//.test(pathname);

  // Check if the current path is protected
  const isProtected = protectedPathRegex.test(pathname);
  
  const token = request.cookies.get('auth_token')?.value;

  // Scenario 1: Unauthenticated user trying to access protected route
  if (isProtected && !token) {
    // Redirect to login page preserving the locale if present, otherwise default to en
    const localeMatch = pathname.match(/^\/(en|de|fr)\//);
    const locale = localeMatch ? localeMatch[1] : 'en';
    
    const loginUrl = new URL(`/${locale}/auth/login`, request.url);
    loginUrl.searchParams.set('next', pathname);
    
    return NextResponse.redirect(loginUrl);
  }

  // Scenario 2: Authenticated user trying to access auth routes (login/register)
  // Exception: /auth/2fa/* routes need authenticated access (setup requires login)
  const is2FARoute = /\/auth\/2fa\//.test(pathname);
  if (isAuthRoute && token && !is2FARoute) {
    const localeMatch = pathname.match(/^\/(en|de|fr)\//);
    const locale = localeMatch ? localeMatch[1] : 'en';
    
    // Redirect to dashboard
    return NextResponse.redirect(new URL(`/${locale}/dashboard`, request.url));
  }

  // Continue with next-intl middleware for locale handling
  return intlMiddleware(request);
}

export const config = {
  // Match all request paths except for:
  // - api (API routes)
  // - _next/static (static files)
  // - _next/image (image optimization files)
  // - favicon.ico (favicon file)
  // - assets (public assets)
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
};
