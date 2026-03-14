import { ReactNode } from "react";
import { Leaf } from 'lucide-react';
import LocaleSwitcher from '@/components/layout/LocaleSwitcher';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

interface AuthLayoutProps {
  children: ReactNode;
}

import { useTranslations } from 'next-intl';

export function AuthLayout({ children }: AuthLayoutProps) {
  const t = useTranslations('auth');

  return (
    <div className="w-full h-screen flex flex-col md:flex-row overflow-hidden bg-background">
      {/* Left Side - Marketing/Image */}
      <div className="hidden md:flex md:w-1/2 lg:w-7/12 relative bg-zinc-900 flex-col justify-end p-12 text-white">
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-100" 
          style={{ backgroundImage: "url('/assets/auth-bg.jpg')" }}
        ></div>
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-900/60 via-zinc-900/10 to-transparent"></div>
        
        <div className="relative z-10 max-w-xl mb-8">
          <div className="flex items-center gap-2 mb-6">
            <Leaf className="text-primary w-8 h-8" />
            <span className="text-white text-2xl font-bold tracking-tight">SolarScout</span>
          </div>
          <h2 className="text-4xl lg:text-5xl font-bold text-white mb-4 leading-tight">
            {t('marketingTitle')}
          </h2>
          <p className="text-gray-300 text-lg max-w-md leading-relaxed">
            {t('marketingDesc')}
          </p>
        </div>
      </div>

      {/* Right Side - Form */}
      <div className="w-full md:w-1/2 lg:w-5/12 flex flex-col h-full bg-background relative overflow-y-auto">
        <div className="flex items-center justify-between pt-8 px-8 pb-0">
          <div className="flex items-center gap-2 md:hidden">
            <Leaf className="text-primary w-8 h-8" />
            <span className="text-foreground text-xl font-bold">SolarScout</span>
          </div>
          <div className="flex items-center gap-4 ml-auto">
            <ThemeToggle />
            <LocaleSwitcher />
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-start md:justify-center px-8 sm:px-12 lg:px-20 py-12">
          {children}
        </div>

        <div className="mt-auto pt-10 px-8 pb-8 text-center md:text-left">
          <p className="text-xs text-muted-foreground">
            {t('copyright', { year: new Date().getFullYear() })}
          </p>
        </div>
      </div>
    </div>
  );
}
