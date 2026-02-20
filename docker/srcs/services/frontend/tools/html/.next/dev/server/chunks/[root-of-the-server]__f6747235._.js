module.exports = [
"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/@opentelemetry/api [external] (next/dist/compiled/@opentelemetry/api, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/@opentelemetry/api", () => require("next/dist/compiled/@opentelemetry/api"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/lib/incremental-cache/tags-manifest.external.js [external] (next/dist/server/lib/incremental-cache/tags-manifest.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/lib/incremental-cache/tags-manifest.external.js", () => require("next/dist/server/lib/incremental-cache/tags-manifest.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/node:async_hooks [external] (node:async_hooks, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("node:async_hooks", () => require("node:async_hooks"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[project]/src/i18n.ts [middleware] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__,
    "locales",
    ()=>locales
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2d$intl$2f$dist$2f$esm$2f$development$2f$server$2f$react$2d$server$2f$getRequestConfig$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__$3c$export__default__as__getRequestConfig$3e$__ = __turbopack_context__.i("[project]/node_modules/next-intl/dist/esm/development/server/react-server/getRequestConfig.js [middleware] (ecmascript) <export default as getRequestConfig>");
;
const locales = [
    'en',
    'de',
    'fr'
];
const __TURBOPACK__default__export__ = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2d$intl$2f$dist$2f$esm$2f$development$2f$server$2f$react$2d$server$2f$getRequestConfig$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__$3c$export__default__as__getRequestConfig$3e$__["getRequestConfig"])(async ({ requestLocale })=>{
    // This typically corresponds to the `[locale]` segment
    let locale = await requestLocale;
    // Validate that the incoming `locale` parameter is valid
    if (!locale || !locales.includes(locale)) {
        locale = 'en'; // Fallback or notFound
    // If you want strict 404:
    // notFound();
    }
    return {
        locale,
        messages: (await __turbopack_context__.f({
            "../messages/de.json": {
                id: ()=>"[project]/messages/de.json (json, async loader)",
                module: ()=>__turbopack_context__.A("[project]/messages/de.json (json, async loader)")
            },
            "../messages/en.json": {
                id: ()=>"[project]/messages/en.json (json, async loader)",
                module: ()=>__turbopack_context__.A("[project]/messages/en.json (json, async loader)")
            },
            "../messages/fr.json": {
                id: ()=>"[project]/messages/fr.json (json, async loader)",
                module: ()=>__turbopack_context__.A("[project]/messages/fr.json (json, async loader)")
            }
        }).import(`../messages/${locale}.json`)).default
    };
});
}),
"[project]/src/proxy.ts [middleware] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "config",
    ()=>config,
    "default",
    ()=>proxy
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/server.js [middleware] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2d$intl$2f$dist$2f$esm$2f$development$2f$middleware$2f$middleware$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next-intl/dist/esm/development/middleware/middleware.js [middleware] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$i18n$2e$ts__$5b$middleware$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/i18n.ts [middleware] (ecmascript)");
;
;
;
// Create the next-intl middleware
const intlMiddleware = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2d$intl$2f$dist$2f$esm$2f$development$2f$middleware$2f$middleware$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__["default"])({
    locales: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$i18n$2e$ts__$5b$middleware$5d$__$28$ecmascript$29$__["locales"],
    defaultLocale: 'en',
    localePrefix: 'always'
});
/**
 * Decode JWT payload and check if it has expired.
 * Uses base64 decode only — no external library needed.
 * Returns true if token is valid (not expired), false otherwise.
 */ function isTokenValid(token) {
    // TODO(auth-live): remove mock token support once real auth service issues JWTs.
    if (token.startsWith('mock_jwt_')) return true;
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return false;
        // Decode the payload (2nd part of JWT)
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8'));
        // Check expiry: `exp` is in seconds since epoch
        if (!payload.exp) return false;
        return payload.exp > Math.floor(Date.now() / 1000);
    } catch  {
        return false;
    }
}
function proxy(request) {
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
        const response = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__["NextResponse"].redirect(loginUrl);
        response.cookies.delete('auth_token');
        return response;
    }
    // Scenario 1: Unauthenticated user trying to access protected route
    if (isProtected && !hasValidToken) {
        const localeMatch = pathname.match(/^\/(en|de|fr)\//);
        const locale = localeMatch ? localeMatch[1] : 'en';
        const loginUrl = new URL(`/${locale}/auth/login`, request.url);
        loginUrl.searchParams.set('next', pathname);
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__["NextResponse"].redirect(loginUrl);
    }
    // Scenario 2: Authenticated user trying to access auth routes (login/register)
    // Exception: /auth/2fa/* routes need authenticated access (setup requires login)
    const is2FARoute = /\/auth\/2fa\//.test(pathname);
    if (isAuthRoute && hasValidToken && !is2FARoute) {
        const localeMatch = pathname.match(/^\/(en|de|fr)\//);
        const locale = localeMatch ? localeMatch[1] : 'en';
        // Redirect to dashboard
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$middleware$5d$__$28$ecmascript$29$__["NextResponse"].redirect(new URL(`/${locale}/dashboard`, request.url));
    }
    // Handle cookie consent status
    const consentCookie = request.cookies.get('cookie_consent');
    const consentStatus = consentCookie ? consentCookie.value === 'true' ? 'granted' : 'denied' : 'missing';
    // Continue with next-intl middleware for locale handling
    const response = intlMiddleware(request);
    // Set the consent status header for the client/server components to consume if needed
    response.headers.set('x-consent-status', consentStatus);
    return response;
}
const config = {
    // Match all request paths except for:
    // - api (API routes)
    // - _next/static (static files)
    // - _next/image (image optimization files)
    // - favicon.ico (favicon file)
    // - assets (public assets)
    matcher: [
        '/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'
    ]
};
}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__f6747235._.js.map