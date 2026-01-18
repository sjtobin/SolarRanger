"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import {
  Map,
  LayoutDashboard,
  Users,
  Settings,
  Bell,
  Menu,
  X,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useAppStore } from "@/stores";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

export default function Navigation() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { user, checkAuth, logout } = useAppStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const handleLogout = async () => {
    await logout();
    router.replace(`/${locale}/auth/login`);
    setUserMenuOpen(false);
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

  const isActive = (href: string) => pathname === href;

  return (
    <>
      {/* Top Header Bar */}
      <header className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between border-b border-surface-border bg-surface-darker px-6 py-3">
        {/* Logo */}
        <div className="flex items-center gap-4">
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
          <Link href={`/${locale}`} className="flex items-center gap-3">
            <div className="flex items-center justify-center size-8 rounded-lg bg-primary/20 text-primary">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-6 h-6"
              >
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
              </svg>
            </div>
            <span className="text-foreground text-lg font-bold tracking-tight">
              EcoScout
            </span>
          </Link>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-8">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-sm font-medium transition-colors",
                isActive(item.href)
                  ? "text-primary border-b-2 border-primary pb-0.5"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right Side Actions */}
        <div className="flex items-center gap-4">
          {/* Theme Toggle */}
          <ThemeToggle />
          
          {/* Language Switcher */}
          <LocaleSwitcher />

          <div className="h-4 w-px bg-border hidden sm:block" />

          {/* Notifications */}
          <button 
            className="flex items-center justify-center size-9 rounded-full hover:bg-accent transition-colors text-muted-foreground hover:text-foreground relative"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-2 right-2 size-2 bg-destructive rounded-full border border-surface-darker" />
          </button>

          {/* User Avatar Dropdown */}
          <div className="relative">
            <button 
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="relative cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring rounded-full" 
              aria-label="User profile"
            >
              <div className="bg-surface-border rounded-full size-9 flex items-center justify-center text-sm font-medium ring-2 ring-border text-foreground overflow-hidden">
                {user?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  <span>{user?.fullName?.charAt(0) || "U"}</span>
                )}
              </div>
              <div className="absolute bottom-0 right-0 size-3 bg-primary rounded-full border-2 border-surface-darker" />
            </button>

            {userMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setUserMenuOpen(false)}
                />
                <div className="absolute top-full right-0 mt-2 z-50 bg-surface-dark border border-surface-border rounded-lg shadow-xl overflow-hidden min-w-[160px] py-1">
                  <div className="px-4 py-2 border-b border-surface-border">
                    <p className="text-sm font-medium text-foreground truncate">{user?.fullName || 'User'}</p>
                    <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                  </div>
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
          "fixed top-[60px] left-0 bottom-0 z-40 w-64 bg-surface-darker border-r border-surface-border transform transition-transform duration-200 lg:hidden",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <nav className="flex flex-col gap-1 p-4">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors",
                isActive(item.href)
                  ? "bg-primary/10 text-primary border border-primary/20"
                  : "text-gray-400 hover:bg-surface-dark hover:text-white"
              )}
            >
              {item.icon}
              <span className="text-sm font-medium">{item.label}</span>
            </Link>
          ))}
        </nav>
      </aside>
    </>
  );
}
