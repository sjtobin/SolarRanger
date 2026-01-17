'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Settings, Download, Share2 } from 'lucide-react';
import { DashboardData } from '@/services/mockDashboardData';
import { SolarChart } from './SolarChart';
import { OverviewCards } from './OverviewCards';
import { useTranslations } from 'next-intl';

interface DashboardTabsProps {
  data: DashboardData;
}

export function DashboardTabs({ data }: DashboardTabsProps) {
  const t = useTranslations('dashboard');

  return (
    <div className="flex flex-col gap-6">
      {/* Header Actions */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{t('assessmentResults')}</h2>
          <p className="text-muted-foreground">
            {t('solarAnalysis')} - Berlin Plot A ({(data.solar.totalAnnualEnergy * 10 / 1000 / 1000).toFixed(2)} ha)
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            {t('exportPdf')}
          </Button>
          <Button variant="outline" size="sm">
            <Share2 className="mr-2 h-4 w-4" />
            {t('share')}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 lg:w-[400px]">
          <TabsTrigger value="overview">{t('overview')}</TabsTrigger>
          <TabsTrigger value="solar">{t('solarAnalysis')}</TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-6">
          <OverviewCards 
            data={data.financial} 
            totalEnergy={data.solar.totalAnnualEnergy} 
          />
          
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
            {/* Quick Solar Preview */}
            <Card className="col-span-4 min-w-0">
              <CardHeader>
                <CardTitle>{t('energyForecast')}</CardTitle>
                <CardDescription>{t('monthlyOutput')}</CardDescription>
              </CardHeader>
              <CardContent className="pl-2">
                <SolarChart 
                  data={data.solar.monthly} 
                />
              </CardContent>
            </Card>

            {/* Recommendations / Next Steps */}
            <Card className="col-span-3 min-w-0">
              <CardHeader>
                <CardTitle>{t('recommendations')}</CardTitle>
                <CardDescription>{t('aiInsights')}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-sm">
                  <li className="flex items-start gap-2">
                    <span className="bg-primary/20 text-primary rounded-full p-1 text-xs">{t('high')}</span>
                    <span>Excellent solar potential due to south-facing orientation.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="bg-blue-500/20 text-blue-500 rounded-full p-1 text-xs">{t('info')}</span>
                    <span>Grid connection point identified 2.5km away.</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* SOLAR TAB */}
        <TabsContent value="solar" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-3">
             <Card className="md:col-span-2 min-w-0">
               <CardHeader>
                 <CardTitle>{t('solarPotentialTitle')}</CardTitle>
                 <CardDescription>
                   {t('estimatedGeneration')}: <span className="text-primary font-bold">{data.solar.totalAnnualEnergy.toLocaleString()} kWh/year</span>
                 </CardDescription>
               </CardHeader>
               <CardContent>
                 <SolarChart 
                   data={data.solar.monthly} 
                 />
               </CardContent>
             </Card>
             <Card>
               <CardHeader>
                 <CardTitle>{t('systemConfig')}</CardTitle>
                 <CardDescription>Mocked Parameters</CardDescription>
               </CardHeader>
               <CardContent className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">{t('tech')}</label>
                    <div className="font-medium">Monocrystalline PERC</div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">{t('mounting')}</label>
                    <div className="font-medium">Ground Mount (Fixed 30°)</div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">{t('inverter')}</label>
                    <div className="font-medium">1.2 DC/AC Ratio</div>
                  </div>
                  <Button variant="outline" className="w-full">
                    <Settings className="mr-2 h-4 w-4" />
                    {t('configure')}
                  </Button>
               </CardContent>
             </Card>
          </div>
        </TabsContent>
        
      </Tabs>
    </div>
  );
}
