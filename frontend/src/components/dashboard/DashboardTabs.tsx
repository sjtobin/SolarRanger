'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Settings, Download, Share2, Save, Check, Loader2, ArrowLeft } from 'lucide-react';
import { DashboardData } from '@/services/mockDashboardData';
import { SolarChart } from './SolarChart';
import { OverviewCards } from './OverviewCards';
import { useTranslations } from 'next-intl';
import { assessmentService } from '@/services/mockAssessmentService';
import { reverseGeocode } from '@/services/geocodingService';

interface DashboardTabsProps {
  data: DashboardData;
  areaHectares: number;
}

export function DashboardTabs({ data, areaHectares }: DashboardTabsProps) {
  const t = useTranslations('dashboard');
  const searchParams = useSearchParams();
  const assessmentId = searchParams.get('id');
  const lat = parseFloat(searchParams.get('lat') || '52.52');
  const lng = parseFloat(searchParams.get('lng') || '13.40');
  
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(!!assessmentId); // Already saved if has ID
  const [locationName, setLocationName] = useState<string | null>(null);

  // Fetch location name on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    reverseGeocode(lat, lng).then((result) => {
      setLocationName(result.placeName);
    });
  }, [lat, lng]);

  const handleSave = async () => {
    setSaving(true);
    
    // Get location name via reverse geocoding
    const geocodeResult = await reverseGeocode(lat, lng);
    // Use location name without date for cleaner display
    const name = geocodeResult.placeName;
    
    await assessmentService.create({
      name,
      areaHectares,
      centerLat: lat,
      centerLng: lng,
    });
    
    setSaving(false);
    setSaved(true);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header Actions */}
      <div className="flex justify-between items-center">
        <div>
          <a 
            href="#"
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors w-fit mb-1"
            onClick={(e) => {
              e.preventDefault();
              window.location.href = window.location.pathname.replace(/\?.*/, '');
            }}
          >
            <ArrowLeft className="w-3 h-3" />
            Back to Saved Assessments
          </a>
          <h2 className="text-2xl font-bold tracking-tight">{t('assessmentResults')}</h2>
          <p className="text-muted-foreground">
            {locationName ? `${locationName} • ` : ''}{t('solarAnalysis')} ({areaHectares.toFixed(2)} ha)
          </p>
        </div>
        <div className="flex gap-2">
          {!saved ? (
            <Button variant="default" size="sm" onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              {t('saveAssessment')}
            </Button>
          ) : (
            <Button size="sm" className="bg-primary text-primary-foreground shadow-sm pointer-events-none">
              <Check className="mr-2 h-4 w-4" />
              Saved
            </Button>
          )}
          <Button variant="outline" size="sm" className="bg-white hover:bg-gray-50 shadow-sm">
            <Download className="mr-2 h-4 w-4" />
            {t('exportPdf')}
          </Button>
          <Button variant="outline" size="sm" className="bg-white hover:bg-gray-50 shadow-sm">
            <Share2 className="mr-2 h-4 w-4" />
            {t('share')}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 lg:w-[400px] bg-white shadow-sm border border-border/50">
          <TabsTrigger 
            value="overview" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            {t('overview')}
          </TabsTrigger>
          <TabsTrigger 
            value="solar"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            {t('solarAnalysis')}
          </TabsTrigger>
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
