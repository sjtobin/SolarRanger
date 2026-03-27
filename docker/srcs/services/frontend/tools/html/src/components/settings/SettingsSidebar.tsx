'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { User, Shield, ShieldCheck, LogOut } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAppStore } from '@/stores/useAppStore';
import { cn, getInitials } from '@/lib/utils';

const navItems = [
  { key: 'profile', href: '/settings', icon: User },
  { key: 'security', href: '/settings/security', icon: ShieldCheck },
  { key: 'privacy', href: '/settings/privacy', icon: Shield },
];

export function SettingsSidebar() {
  const t = useTranslations('settings');
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const { user, logout, resetStore: resetAppStore } = useAppStore();

  const handleLogout = async () => {
    // 1. Kill active jobs if any
    const currentJobId = (await import('@/stores/useMapStore')).useMapStore.getState().jobId;
    if (currentJobId) {
      try {
        await fetch(`/api/jobs/${currentJobId}`, { method: 'DELETE' });
      } catch (err) {
        console.error('Failed to cancel job during logout:', err);
      }
    }

    // 2. Perform API logout
    await logout();

    // 3. Reset all stores
    (await import('@/stores/useMapStore')).useMapStore.getState().resetStore();
    resetAppStore();

    // 4. Redirect
    router.push(`/${locale}/auth/login`);
  };
  const isActive = (href: string) => {
    // Remove locale prefix for comparison
    const pathWithoutLocale = (pathname ?? '').replace(/^\/[a-z]{2}/, '');
    if (href === '/settings') {
      return pathWithoutLocale === '/settings' || pathWithoutLocale === '/settings/';
    }
    return pathWithoutLocale?.startsWith(href);
  };

  return (
    <aside className="hidden md:flex flex-col fixed left-0 top-16 bottom-0 w-64 bg-surface-darker border-r border-surface-border pt-6 pb-4 px-4 overflow-y-auto z-10">
      {/* Profile Snippet */}
      <div className="flex items-center gap-3 mb-8 px-2">
        <Avatar className="h-12 w-12">
          <AvatarImage src={user?.avatarUrl || undefined} alt={user?.fullName} />
          <AvatarFallback className="bg-primary/20 text-primary">
            {user?.fullName ? getInitials(user.fullName) : 'U'}
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-col overflow-hidden">
          <h1 className="text-foreground text-sm font-semibold truncate">
            {user?.fullName || 'User'}
          </h1>
          <p className="text-muted-foreground text-xs truncate capitalize">
            {user?.role || 'Member'}
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="flex flex-col gap-1">
        <div className="px-3 py-2">
          <p className="text-muted-foreground text-xs font-bold uppercase tracking-wider">
            {t('account')}
          </p>
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all group',
                active
                  ? 'bg-surface-dark border border-surface-border text-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-surface-dark hover:text-foreground'
              )}
            >
              <Icon
                className={cn(
                  'h-5 w-5 transition-colors',
                  active ? 'text-primary' : 'group-hover:text-primary'
                )}
              />
              <p className="text-sm font-medium">{t(`nav.${item.key}`)}</p>
            </Link>
          );
        })}
      </div>

      {/* Sign Out */}
      <div className="mt-auto pt-6 border-t border-surface-border">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-all w-full"
        >
          <LogOut className="h-5 w-5" />
          <p className="text-sm font-medium">{t('signOut')}</p>
        </button>
      </div>
    </aside>
  );
}
