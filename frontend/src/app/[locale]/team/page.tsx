import { getTranslations, setRequestLocale } from "next-intl/server";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function TeamPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("team");

  return (
    <div className="container mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">{t("title")}</h1>
      <div className="bg-surface-dark border border-surface-border p-8 rounded-lg text-center">
        <p className="text-text-secondary">Team management features coming soon.</p>
      </div>
    </div>
  );
}
