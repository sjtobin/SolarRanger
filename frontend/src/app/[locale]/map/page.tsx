import { getTranslations, setRequestLocale } from "next-intl/server";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function MapPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("map");

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] p-4">
      <h1 className="text-2xl font-bold mb-4">{t("title")}</h1>
      <div className="flex-1 bg-surface-dark border border-surface-border rounded-lg flex items-center justify-center">
        <p className="text-text-secondary">Map Component Loading...</p>
      </div>
    </div>
  );
}
