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

/**
 * Decode JWT payload and check if it has expired.
 * Uses base64 decode only — no external library needed.
 * Returns true if token is valid (not expired), false otherwise.
 */
function isTokenValid(token: string): boolean {
  // TODO(auth-live): remove mock token support once real auth service issues JWTs.
  if (token.startsWith('mock_jwt_')) return true;

  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;

    // Decode the payload (2nd part of JWT)
    const payload = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf-8')
    );

    // Check expiry: `exp` is in seconds since epoch
    if (!payload.exp) return false;
    return payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Define protected routes
  // Root/Landing and app routes require login.
  // Matches: /, /en, /en/, /en/dashboard, /en/map, /en/settings, etc.
  const protectedPathRegex = /^\/(?:(en|de|fr)\/?)?(?:dashboard|map|settings|assessments|team|chat|profile)?(?:\/.*)?$/;
  
  // Public routes that don't require auth (even though they match the regex above)
  const publicPathRegex = /^\/(?:(en|de|fr)\/)?(?:terms|privacy)(?:\/.*)?$/;

  // Auth routes (login, register, etc.)
  const isAuthRoute = /^\/(?:(en|de|fr)\/)?auth\//.test(pathname);

  // Check if the current path is protected
  const isProtected = protectedPathRegex.test(pathname) && !publicPathRegex.test(pathname) && !isAuthRoute;
  
  const token = request.cookies.get('auth_token')?.value;

  // Validate token: must exist AND not be expired
  const hasValidToken = token ? isTokenValid(token) : false;

  // If token exists but is expired, delete the stale cookie
  if (token && !hasValidToken) {
    const localeMatch = pathname.match(/^\/(en|de|fr)\//);
    const locale = localeMatch ? localeMatch[1] : 'en';
    
    const loginUrl = new URL(`/${locale}/auth/login`, request.url);
    if (isProtected) loginUrl.searchParams.set('next', pathname);
    
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete('auth_token');
    return response;
  }

  // Scenario 1: Unauthenticated user trying to access protected route
  if (isProtected && !hasValidToken) {
    const localeMatch = pathname.match(/^\/(en|de|fr)\//);
    const locale = localeMatch ? localeMatch[1] : 'en';
    
    const loginUrl = new URL(`/${locale}/auth/login`, request.url);
    loginUrl.searchParams.set('next', pathname);
    
    return NextResponse.redirect(loginUrl);
  }

  // // Scenario 2: Authenticated user trying to access auth routes (login/register)
  // // Exception: /auth/2fa/* routes need authenticated access (setup requires login)
  // const is2FARoute = /\/auth\/2fa\//.test(pathname);
  // if (isAuthRoute && hasValidToken && !is2FARoute) {
  //   const localeMatch = pathname.match(/^\/(en|de|fr)\//);
  //   const locale = localeMatch ? localeMatch[1] : 'en';
  //   
  //   // Redirect to dashboard
  //   return NextResponse.redirect(new URL(`/${locale}/dashboard`, request.url));
  // }

  // Handle cookie consent status
  const consentCookie = request.cookies.get('cookie_consent');
  const consentStatus = consentCookie ? (consentCookie.value === 'true' ? 'granted' : 'denied') : 'missing';
  
  // Continue with next-intl middleware for locale handling
  const response = intlMiddleware(request);
  
  // Set the consent status header for the client/server components to consume if needed
  response.headers.set('x-consent-status', consentStatus);

  return response;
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
