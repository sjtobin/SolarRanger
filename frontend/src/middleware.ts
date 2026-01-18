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
  // These regex patterns match /dashboard, /map, /settings, /assessments, /team 
  // optionally preceded by a locale (/en, /de, /fr)
  const protectedPathRegex = /^\/(?:(en|de|fr)\/)?(?:dashboard|map|settings|assessments|team|chat)(?:\/.*)?$/;

  // Check if the current path is protected
  const isProtected = protectedPathRegex.test(pathname);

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
    '/((?!api|_next/static|_next/image|favicon.ico|assets).*)',
  ],
};
