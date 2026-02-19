import { setRequestLocale } from "next-intl/server";
import { TeamPageClient } from "@/components/team/TeamPageClient";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function TeamPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="container mx-auto p-6 pt-4 md:pt-8 lg:px-12 xl:px-16">
      {/* Decorative gradient */}
      <div className="fixed top-0 left-0 w-full h-96 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none -z-10" />
      
      <TeamPageClient />
    </div>
  );
}
