import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

interface HomePageProps {
  params: Promise<{ locale: string }>;
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  
  // Enable static rendering
  setRequestLocale(locale);

  // Redirect to dashboard (which is protected by middleware)
  // This forces users to login if they aren't authenticated
  redirect(`/${locale}/dashboard`);
}
