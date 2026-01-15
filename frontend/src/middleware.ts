import createMiddleware from 'next-intl/middleware';
import { locales } from './i18n';

// next-intl middleware for locale handling
export default createMiddleware({
  // A list of all locales that are supported
  locales: locales,

  // Used when no locale matches
  defaultLocale: 'en',

  // Always prefix all locales
  localePrefix: 'always'
});

export const config = {
  // Match only internationalized pathnames
  matcher: [
    // Match root
    '/',
    // Match all locale pathnames
    '/(en|de|fr)/:path*'
  ]
};
