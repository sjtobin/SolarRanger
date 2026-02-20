'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { User, Shield, ShieldCheck } from 'lucide-react';

const navItems = [
  { key: 'profile', href: '/settings', icon: User },
  { key: 'security', href: '/settings/security', icon: ShieldCheck },
  { key: 'privacy', href: '/settings/privacy', icon: Shield },
];

export function MobileSettingsNav() {
  const t = useTranslations('settings');
  const pathname = usePathname();

  const isActive = (href: string) => {
    // Remove locale prefix for comparison
    const pathWithoutLocale = (pathname ?? '').replace(/^\/[a-z]{2}/, '');
    if (href === '/settings') {
      return pathWithoutLocale === '/settings' || pathWithoutLocale === '/settings/';
    }
    return pathWithoutLocale?.startsWith(href);
  };

  return (
    <div className="md:hidden flex overflow-x-auto border-b border-surface-border bg-surface-dark mb-0 -mx-6 px-6 transition-all">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.key}
            href={item.href}
            className={cn(
              'flex items-center gap-2 px-4 py-3 border-b-2 text-sm font-medium whitespace-nowrap transition-colors',
              active
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{t(`nav.${item.key}`)}</span>
          </Link>
        );
      })}
    </div>
  );
}
