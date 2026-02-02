import { Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { DashboardContent } from '@/components/dashboard/DashboardContent';

export default async function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  
  // Note: For Server Components, we use getTranslations
  const { getTranslations } = await import('next-intl/server');
  const t = await getTranslations({ locale, namespace: 'common' });

  return (
    <div className="flex flex-col min-h-screen px-6 pb-6 pt-2 md:px-8 md:pb-8 md:pt-4 space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/${locale}/map`}>
          <Button variant="ghost" size="sm">
             <ArrowLeft className="mr-2 h-4 w-4" />
             {t('backToMap')}
          </Button>
        </Link>
      </div>

      <Suspense fallback={<div className="text-center p-10">{t('loadingAnalytics')}</div>}>
         <DashboardContent />
      </Suspense>
    </div>
  );
}
