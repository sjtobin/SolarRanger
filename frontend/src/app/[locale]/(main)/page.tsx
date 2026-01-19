import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import { ArrowRight, LayoutDashboard, Map as MapIcon, Sun, Zap } from "lucide-react";

interface HomePageProps {
  params: Promise<{ locale: string }>;
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("nav");

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex flex-col justify-center overflow-hidden">
      {/* Background Decor */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Dot Pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] opacity-50" />
        {/* Gradient Blob */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[100px] opacity-20 pointer-events-none" />
      </div>

      <div className="container relative z-10 mx-auto p-6 lg:px-12 xl:px-16">
        {/* Hero Section */}
        <div className="flex flex-col items-center text-center mb-20">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-8">
            <span className="text-primary">Solar</span>Scout
          </h1>
          <p className="text-xl md:text-2xl text-muted-foreground max-w-2xl mb-10 leading-relaxed">
            Powering the Future with Renewable Intelligence. Analyze solar potential for any location with precision.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
            <Link
              href={`/${locale}/map`}
              className="inline-flex items-center justify-center rounded-lg bg-primary px-8 py-4 text-base font-medium text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all hover:scale-105"
            >
              {t("map")}
              <ArrowRight className="ml-2 h-5 w-5" />
            </Link>
            <Link
              href={`/${locale}/dashboard`}
              className="inline-flex items-center justify-center rounded-lg border border-surface-border bg-surface-dark/80 backdrop-blur-sm px-8 py-4 text-base font-medium text-foreground shadow-sm hover:bg-surface-border/50 transition-colors"
            >
              {t("dashboard")}
              <LayoutDashboard className="ml-2 h-5 w-5 text-muted-foreground" />
            </Link>
          </div>
        </div>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {/* Card 1: Map */}
          <div className="group relative bg-surface-dark/50 backdrop-blur-md border border-surface-border rounded-2xl p-8 hover:border-primary/50 transition-colors overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center mb-6 ring-1 ring-blue-500/20 group-hover:scale-110 transition-transform duration-300">
                <MapIcon className="w-6 h-6 text-blue-500" />
              </div>
              <h3 className="text-xl font-semibold mb-3">Interactive Map</h3>
              <p className="text-muted-foreground leading-relaxed">
                Draw polygons on 3D terrain to analyze any location for renewable energy potential.
              </p>
            </div>
          </div>

          {/* Card 2: Solar */}
          <div className="group relative bg-surface-dark/50 backdrop-blur-md border border-surface-border rounded-2xl p-8 hover:border-primary/50 transition-colors overflow-hidden">
             <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
             <div className="relative z-10">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center mb-6 ring-1 ring-amber-500/20 group-hover:scale-110 transition-transform duration-300">
                <Sun className="w-6 h-6 text-amber-500" />
              </div>
              <h3 className="text-xl font-semibold mb-3">Solar Analysis</h3>
              <p className="text-muted-foreground leading-relaxed">
                Get detailed solar irradiance data with monthly breakdowns and optimal panel orientation.
              </p>
            </div>
          </div>

          {/* Card 3: Finance (New) */}
          <div className="group relative bg-surface-dark/50 backdrop-blur-md border border-surface-border rounded-2xl p-8 hover:border-primary/50 transition-colors overflow-hidden">
             <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
             <div className="relative z-10">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center mb-6 ring-1 ring-emerald-500/20 group-hover:scale-110 transition-transform duration-300">
                <Zap className="w-6 h-6 text-emerald-500" />
              </div>
              <h3 className="text-xl font-semibold mb-3">ROI Calculation</h3>
              <p className="text-muted-foreground leading-relaxed">
                Estimate energy production, financial returns, and CO2 savings for your project.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
