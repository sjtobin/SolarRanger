import { TwoFactorVerify } from '@/components/auth/TwoFactorVerify';
import { setRequestLocale } from 'next-intl/server';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function TwoFactorVerifyPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <TwoFactorVerify />
      </div>
    </div>
  );
}
