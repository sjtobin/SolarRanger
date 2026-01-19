import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";

interface HomePageProps {
  params: Promise<{ locale: string }>;
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("nav");

  return (
    <div className="container mx-auto p-6 pt-20 lg:px-12 xl:px-16">
      {/* Hero Section */}
      <div className="flex flex-col items-center text-center mb-16">
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6">
          <span className="text-primary">Eco</span>Scout
        </h1>
        <p className="text-xl text-muted-foreground max-w-2xl mb-8">
          Powering the Future with Renewable Intelligence. Analyze solar and wind potential for any location.
        </p>
        <div className="flex gap-4">
          <Link
            href={`/${locale}/map`}
            className="inline-flex items-center justify-center rounded-lg bg-primary px-8 py-3 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors"
          >
            {t("map")}
          </Link>
          <Link
            href={`/${locale}/dashboard`}
            className="inline-flex items-center justify-center rounded-lg border border-surface-border bg-surface-dark px-8 py-3 text-sm font-medium text-foreground shadow-sm hover:bg-muted/50 transition-colors"
          >
            {t("dashboard")}
          </Link>
        </div>
      </div>

      {/* Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
        <div className="bg-surface-dark border border-surface-border rounded-xl p-6">
          <div className="text-3xl mb-4">🗺️</div>
          <h3 className="text-lg font-semibold mb-2">Interactive Map</h3>
          <p className="text-muted-foreground text-sm">
            Draw polygons on 3D terrain to analyze any location for renewable energy potential.
          </p>
        </div>
        <div className="bg-surface-dark border border-surface-border rounded-xl p-6">
          <div className="text-3xl mb-4">☀️</div>
          <h3 className="text-lg font-semibold mb-2">Solar Analysis</h3>
          <p className="text-muted-foreground text-sm">
            Get detailed solar irradiance data with monthly breakdowns and optimal panel orientation.
          </p>
        </div>
        <div className="bg-surface-dark border border-surface-border rounded-xl p-6">
          <div className="text-3xl mb-4">💨</div>
          <h3 className="text-lg font-semibold mb-2">Wind Assessment</h3>
          <p className="text-muted-foreground text-sm">
            Analyze wind patterns with directional distribution and seasonal variations.
          </p>
        </div>
      </div>
    </div>
  );
}
