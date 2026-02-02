import { TwoFactorSetup } from '@/components/auth/TwoFactorSetup';
import { setRequestLocale } from 'next-intl/server';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function TwoFactorSetupPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-4xl">
        <TwoFactorSetup />
      </div>
    </div>
  );
}
