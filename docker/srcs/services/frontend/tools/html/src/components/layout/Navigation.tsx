"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import {
  Map,
  LayoutDashboard,
  Users,
  Settings,
  Menu,
  X,
  Leaf,
  MessageSquare,
  FileText,
  Shield,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useAppStore } from "@/stores";
import { useMapStore } from "@/stores/useMapStore";
import LocaleSwitcher from "./LocaleSwitcher";
import { ThemeToggle } from "./ThemeToggle";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

export default function Navigation() {
  const t = useTranslations("nav");
  const tAuth = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { user, checkAuth, logout, isLoading } = useAppStore();
  const isAuthenticated = !!user;
  const { jobStatus } = useMapStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [jobSucceeded, setJobSucceeded] = useState(false);

  // Show notification badge when job succeeds
  useEffect(() => {
    if (jobStatus === "SUCCEEDED") setJobSucceeded(true);
  }, [jobStatus]);

  useEffect(() => {
    checkAuth();

    // Global heartbeat to keep the user online (updates lastSeen every 10s)
    const heartbeatParams = setInterval(() => {
      checkAuth(true);
    }, 10_000);

    return () => clearInterval(heartbeatParams);
  }, [checkAuth]);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout(); // Clear cookie first
    router.replace(`/${locale}/auth/login`); // Then navigate
  };

  // Check if user is admin to show admin-only nav items
  const isAdmin = user?.role === 'admin';

  const navItems: NavItem[] = [
    {
      href: `/${locale}/map`,
      label: t("map"),
      icon: <Map className="w-5 h-5" />,
    },
    {
      href: `/${locale}/dashboard`,
      label: t("dashboard"),
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    // Team is only visible to Admin users
    ...(isAdmin ? [{
      href: `/${locale}/team`,
      label: t("team"),
      icon: <Users className="w-5 h-5" />,
    }] : []),
    {
      href: `/${locale}/settings`,
      label: t("settings"),
      icon: <Settings className="w-5 h-5" />,
    },
  ];

  const isActive = (href: string) => {
    return pathname === href || (pathname?.startsWith(`${href}/`) ?? false);
  };

  return (
    <>
      {/* Top Header Bar */}
      <header className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between border-b border-surface-border bg-surface-darker px-4 lg:px-6 py-3">
        {/* Logo */}
        <div className="flex items-center gap-3 lg:gap-4">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden flex items-center justify-center size-9 rounded-lg hover:bg-accent transition-colors text-foreground"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
          <Link href={`/${locale}`} className="flex items-center gap-2">
            <Leaf className="w-8 h-8 text-primary" />
            <span className="text-foreground text-xl font-bold tracking-tight">
              SolarScout
            </span>
          </Link>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-8">
          {navItems.map((item) => {
            const isDashboard = item.href.includes('/dashboard');
            const showBadge = isDashboard && jobSucceeded;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => { if (isDashboard) setJobSucceeded(false); }}
                className={cn(
                  "relative text-sm font-medium transition-colors",
                  isActive(item.href)
                    ? "text-primary border-b-2 border-primary pb-0.5"
                    : "text-muted-foreground hover:text-foreground",
                  showBadge && "text-primary animate-pulse"
                )}
              >
                {item.label}
                {showBadge && (
                  <span className="absolute -top-1.5 -right-2 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary" />
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Side Actions */}
        <div className="flex items-center gap-2 lg:gap-4">
          {/* Desktop Only Actions */}
          <div className="hidden lg:flex items-center gap-2">
            {/* Chat Toggle Button */}
            <button
              onClick={() => useAppStore.getState().toggleChat()}
              className={cn(
                "p-2 rounded-lg transition-colors",
                useAppStore.getState().isChatOpen
                  ? "bg-primary/20 text-primary"
                  : "hover:bg-accent text-muted-foreground hover:text-foreground"
              )}
              title="SolarAssistant"
            >
              <MessageSquare className="w-5 h-5" />
            </button>
            <ThemeToggle />
            <LocaleSwitcher />
            <div className="h-4 w-px bg-border" />
          </div>

          {/* Mobile Chat Button (visible on all screens) */}
          <button
            onClick={() => useAppStore.getState().toggleChat()}
            className={cn(
              "lg:hidden p-2 rounded-lg transition-colors",
              useAppStore.getState().isChatOpen
                ? "bg-primary/20 text-primary"
                : "hover:bg-accent text-muted-foreground hover:text-foreground"
            )}
            title="SolarAssistant"
          >
            <MessageSquare className="w-5 h-5" />
          </button>

          {/* User Avatar Dropdown */}
          <div className="relative">
            {!isAuthenticated ? (
              <Link
                href={`/${locale}/auth/login`}
                className="px-3 py-2 text-sm rounded-lg border border-border text-foreground hover:bg-accent transition-colors"
              >
                {tAuth('login')}
              </Link>
            ) : (
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="relative cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring rounded-full"
                aria-label="User profile"
              >
                <div className="bg-surface-border rounded-full size-9 flex items-center justify-center text-sm font-medium ring-2 ring-border text-foreground overflow-hidden">
                  {isLoading ? (
                    <div className="w-full h-full bg-surface-border animate-pulse" />
                  ) : user?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                  ) : (
                    <span>{user?.fullName?.charAt(0) ?? '?'}</span>
                  )}
                </div>
                <div className="absolute bottom-0 right-0 size-3 bg-primary rounded-full border-2 border-surface-darker" />
              </button>
            )}

            {userMenuOpen && user && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setUserMenuOpen(false)}
                />
                <div className="absolute top-full right-0 mt-2 z-50 bg-surface-dark border border-surface-border rounded-lg shadow-xl overflow-hidden min-w-[160px] py-1">
                  <div className="px-4 py-2 border-b border-surface-border">
                    {isLoading ? (
                      <div className="space-y-1">
                        <div className="h-4 w-24 bg-surface-border animate-pulse rounded" />
                        <div className="h-3 w-32 bg-surface-border animate-pulse rounded" />
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-medium text-foreground truncate">{user?.fullName}</p>
                        <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                      </>
                    )}
                  </div>
                  <Link
                    href={`/${locale}/terms`}
                    onClick={() => setUserMenuOpen(false)}
                    className="w-full px-4 py-2 text-left text-sm text-muted-foreground hover:bg-surface-border/50 hover:text-foreground transition-colors flex items-center gap-2"
                  >
                    <FileText className="h-4 w-4" />
                    <span>{t('termsOfService')}</span>
                  </Link>
                  <Link
                    href={`/${locale}/privacy`}
                    onClick={() => setUserMenuOpen(false)}
                    className="w-full px-4 py-2 text-left text-sm text-muted-foreground hover:bg-surface-border/50 hover:text-foreground transition-colors flex items-center gap-2"
                  >
                    <Shield className="h-4 w-4" />
                    <span>{t('privacyPolicy')}</span>
                  </Link>
                  <div className="border-t border-surface-border my-1" />
                  <button
                    onClick={handleLogout}
                    className="w-full px-4 py-2 text-left text-sm text-destructive hover:bg-destructive/10 transition-colors flex items-center gap-2"
                  >
                    <span>{t('logout') || 'Log Out'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <aside
        className={cn(
          "fixed top-[60px] left-0 bottom-0 z-40 w-64 bg-surface-darker border-r border-surface-border transform transition-transform duration-200 lg:hidden flex flex-col",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <nav className="flex-1 flex flex-col gap-1 p-4">
          {navItems.map((item) => {
            const isDashboard = item.href.includes('/dashboard');
            const showBadge = isDashboard && jobSucceeded;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => { setMobileMenuOpen(false); if (isDashboard) setJobSucceeded(false); }}
                className={cn(
                  "relative flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors",
                  isActive(item.href)
                    ? "bg-primary/10 text-primary border border-primary/20"
                    : "text-gray-400 hover:bg-surface-dark hover:text-white"
                )}
              >
                {item.icon}
                <span className="text-sm font-medium">{item.label}</span>
                {showBadge && (
                  <span className="ml-auto flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-2.5 w-2.5 rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary" />
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Mobile Sidebar Footer with Controls */}
        <div className="p-4 border-t border-surface-border flex flex-col gap-4 bg-surface-dark/50">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Theme</span>
            <ThemeToggle />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Language</span>
            <LocaleSwitcher />
          </div>
        </div>
      </aside>
    </>
  );
}
