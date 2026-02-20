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
  // Root path (Home) is now protected - requires login
  // Matches: /, /en, /en/, /en/dashboard, /de/map, etc.
  const protectedPathRegex = /^\/(en|de|fr)?\/?(?:dashboard|map|settings|assessments|team|chat)?(?:\/.*)?$/;
  
  // Exclude auth routes from protection
  const isAuthRoute = /^\/(?:(en|de|fr)\/)?auth\//.test(pathname);

  // Check if the current path is protected (and not an auth route)
  const isProtected = protectedPathRegex.test(pathname) && !isAuthRoute;

  // If protected, check for auth token
  if (isProtected) {
    const token = request.cookies.get('auth_token')?.value;

    if (!token) {
      // Redirect to login page preserving the locale if present, otherwise default to en
      const localeMatch = pathname.match(/^\/(en|de|fr)\//);
      const locale = localeMatch ? localeMatch[1] : 'en';
      
      const loginUrl = new URL(`/${locale}/auth/login`, request.url);
      // Optional: Add ?next=... to redirect back after login
      loginUrl.searchParams.set('next', pathname);
      
      return NextResponse.redirect(loginUrl);
    }
  }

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
