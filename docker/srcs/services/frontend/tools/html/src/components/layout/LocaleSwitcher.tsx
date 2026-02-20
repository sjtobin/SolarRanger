"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const locales = ["en", "de", "fr"] as const;

export default function LocaleSwitcher() {
  const t = useTranslations("locale");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  const handleLocaleChange = (newLocale: string) => {
    // Replace the locale in the pathname
    const segments = (pathname ?? "/").split("/");
    if (!segments) return;
    segments[1] = newLocale;
    const newPath = segments?.join("/");
    router.push(newPath);
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="hidden sm:flex items-center gap-1 text-muted-foreground hover:text-foreground text-xs font-semibold uppercase tracking-wider transition-colors"
      >
        {locale.toUpperCase()}
        <ChevronDown className={cn("w-3 h-3 transition-transform", isOpen && "rotate-180")} />
      </button>

      {/* Mobile: Pill-style switcher like in prototype */}
      <div className="flex sm:hidden items-center gap-1 bg-surface-dark rounded-full p-1 pr-3 border border-surface-border">
        {locales.map((loc) => (
          <button
            key={loc}
            onClick={() => handleLocaleChange(loc)}
            className={cn(
              "flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold transition-colors",
              locale === loc
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent"
            )}
          >
            {loc.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Desktop Dropdown */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute top-full right-0 mt-2 z-50 bg-surface-dark border border-surface-border rounded-lg shadow-xl overflow-hidden min-w-[120px]">
            {locales.map((loc) => (
              <button
                key={loc}
                onClick={() => handleLocaleChange(loc)}
                className={cn(
                  "w-full px-4 py-2 text-left text-sm transition-colors flex items-center justify-between",
                  locale === loc
                    ? "bg-primary/10 text-primary"
                    : "text-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <span>{t(loc)}</span>
                {locale === loc && (
                  <span className="w-2 h-2 rounded-full bg-primary" />
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
