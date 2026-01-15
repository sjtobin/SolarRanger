import { getTranslations, setRequestLocale } from "next-intl/server";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function DashboardPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("dashboard");

  return (
    <div className="container mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">{t("title")}</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-surface-dark border border-surface-border p-6 rounded-lg h-40">
          <h3 className="font-semibold mb-2">Total Assessments</h3>
          <p className="text-3xl font-bold text-primary">0</p>
        </div>
        <div className="bg-surface-dark border border-surface-border p-6 rounded-lg h-40">
          <h3 className="font-semibold mb-2">Saved Areas</h3>
          <p className="text-3xl font-bold text-primary">0</p>
        </div>
      </div>
    </div>
  );
}
