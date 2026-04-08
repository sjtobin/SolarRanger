'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/stores';
import { useLocale } from 'next-intl';

interface AuthGuardProps {
  children: React.ReactNode;
}

/**
 * AuthGuard Component
 * 
 * Monitors the authentication state from the Zustand store.
 * If the user state becomes null/undefined (isAuthenticated is false) 
 * and loading is finished, it forces a hard redirect to the login page.
 */
export function AuthGuard({ children }: AuthGuardProps) {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const isLoading = useAppStore((state) => state.isLoading);
  const checkAuth = useAppStore((state) => state.checkAuth);
  const resetStore = useAppStore((state) => state.resetStore);

  const pathname = usePathname();
  const locale = useLocale();

  useEffect(() => {
    if (!isAuthenticated) {
      checkAuth();
    }
  }, [checkAuth, isAuthenticated]);

  useEffect(() => {
    // If loading is finished and we are still not authenticated, redirect to login.
    if (!isLoading && !isAuthenticated) {
      console.log("[AuthGuard] Session invalidated or missing, redirecting to login...");
      resetStore();
      window.location.href = `/${locale}/auth/login?next=${encodeURIComponent(pathname || '')}`;
    }
  }, [isLoading, isAuthenticated, pathname, locale, resetStore]);

  // If we are already authenticated, render children immediately (no flicker).
  // Only show the loader if we are in the initial loading state WITHOUT a user.
  if (isLoading && !isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background text-foreground">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium animate-pulse text-muted-foreground">Verifying session...</p>
        </div>
      </div>
    );
  }

  // If we are not authenticated and not loading, we'll be redirected by the useEffect above.
  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
