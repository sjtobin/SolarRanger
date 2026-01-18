import { getTranslations, setRequestLocale } from "next-intl/server";
import { ThemeToggle } from "@/components/ThemeToggle";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function SettingsPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("settings");

  return (
    <div className="container mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">{t("title")}</h1>
      <div className="max-w-2xl bg-surface-dark border border-surface-border p-6 rounded-lg">
        <h2 className="text-xl font-semibold mb-4">General Settings</h2>
        <div className="space-y-4">
          <div className="flex justify-between items-center p-4 bg-background-dark rounded border border-surface-border">
            <span>Dark Mode</span>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </div>
  );
}
