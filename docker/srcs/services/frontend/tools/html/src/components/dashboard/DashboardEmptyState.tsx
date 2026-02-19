'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MapPin, ArrowRight } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

/**
 * Empty state shown when user accesses Dashboard without an assessment.
 * Guides user to the Map page to draw their first polygon.
 */
export function DashboardEmptyState() {
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) || 'en';
  const t = useTranslations('dashboard');

  const handleGoToMap = () => {
    router.push(`/${locale}/map`);
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="max-w-md p-8 text-center">
        {/* Icon */}
        <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-6">
          <MapPin className="w-8 h-8 text-primary" />
        </div>

        {/* Title */}
        <h2 className="text-2xl font-bold mb-3">
          {t('emptyStateTitle')}
        </h2>

        {/* Description */}
        <p className="text-muted-foreground mb-6">
          {t('emptyStateDescription')}
        </p>

        {/* CTA Button */}
        <Button onClick={handleGoToMap} size="lg" className="gap-2">
          {t('goToMap')}
          <ArrowRight className="w-4 h-4" />
        </Button>
      </Card>
    </div>
  );
}
