'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardData } from '@/services/mockDashboardData';
import { Euro, Timer, TrendingUp, Leaf } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface OverviewCardsProps {
  data: DashboardData['financial'];
  totalEnergy: number;
}

export function OverviewCards({ data, totalEnergy }: OverviewCardsProps) {
  const t = useTranslations('dashboard');

  return (
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
      {/* Annual Revenue */}
      <Card className="py-3 gap-1">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-1">
          <CardTitle className="text-sm font-medium">{t('estAnnualRevenue')}</CardTitle>
          <Euro className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="px-4 pb-1">
          <div className="text-2xl font-bold">€{data.annualRevenue.toLocaleString()}</div>
          <p className="text-xs text-muted-foreground">
            {t('revenueDesc')}
          </p>
        </CardContent>
      </Card>

      {/* Payback Period */}
      <Card className="py-3 gap-1">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-1">
          <CardTitle className="text-sm font-medium">{t('paybackPeriod')}</CardTitle>
          <Timer className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="px-4 pb-1">
          <div className="text-2xl font-bold">{data.paybackPeriod} Years</div>
          <p className="text-xs text-muted-foreground">
            {t('roiLabel')}: <span className="text-primary">{data.roi}%</span>
          </p>
        </CardContent>
      </Card>

      {/* Total Energy */}
      <Card className="py-3 gap-1">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-1">
          <CardTitle className="text-sm font-medium">{t('solarEnergyOutput')}</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="px-4 pb-1">
          <div className="text-2xl font-bold">{(totalEnergy / 1000).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MWh</div>
          <p className="text-xs text-muted-foreground">
            {t('pvPotential')}
          </p>
        </CardContent>
      </Card>

      {/* CO2 Savings */}
      <Card className="py-3 gap-1">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-1">
          <CardTitle className="text-sm font-medium">{t('co2Savings')}</CardTitle>
          <Leaf className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="px-4 pb-1">
          <div className="text-2xl font-bold">{data.co2Savings.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Tons</div>
          <p className="text-xs text-muted-foreground">
            {t('co2Desc')}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
